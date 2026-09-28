import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'

import { supabase } from '@/lib/supabase'

import { notifyTablesChanged } from './events'
import { generateDueEntries } from './recurring'
import { BOOLEAN_COLUMNS, SYNCED_TABLES, type SyncedTable } from './schema'
import { setSyncHandler } from './sync-signal'

// Two-way sync between the phone's database and Supabase.
//  push: upload every record in the outbox (parents before children).
//  pull: download rows changed since the last pull. A record with local
//        changes still waiting in the outbox keeps the local version.
// The server stamps updated_at, so pulls don't depend on the phone's clock.

const COLUMNS: Record<SyncedTable, string[]> = {
  books: ['id', 'user_id', 'name', 'icon', 'is_default', 'created_at', 'updated_at', 'deleted_at'],
  accounts: ['id', 'user_id', 'name', 'kind', 'icon', 'starting_balance_cents', 'sort_order', 'archived', 'created_at', 'updated_at', 'deleted_at'],
  categories: ['id', 'user_id', 'type', 'key', 'name', 'icon', 'tint', 'sort_order', 'hidden', 'created_at', 'updated_at', 'deleted_at'],
  recurring: [
    'id', 'user_id', 'book_id', 'category_id', 'account_id', 'type', 'amount_cents', 'note', 'frequency',
    'start_date', 'next_date', 'end_date', 'paused', 'created_at', 'updated_at', 'deleted_at',
  ],
  entries: [
    'id', 'user_id', 'book_id', 'category_id', 'account_id', 'type', 'amount_cents', 'note',
    'occurred_at', 'receipt_path', 'recurring_id', 'created_at', 'updated_at', 'deleted_at',
  ],
  budgets: ['id', 'user_id', 'category_id', 'amount_cents', 'created_at', 'updated_at', 'deleted_at'],
  transfers: [
    'id', 'user_id', 'from_account_id', 'to_account_id', 'amount_cents', 'note', 'occurred_at',
    'created_at', 'updated_at', 'deleted_at',
  ],
  savings_plans: [
    'id', 'user_id', 'name', 'kind', 'goal_cents', 'step_cents', 'start_date', 'dog', 'archived',
    'created_at', 'updated_at', 'deleted_at',
  ],
  savings_deposits: [
    'id', 'user_id', 'plan_id', 'amount_cents', 'slot', 'note', 'occurred_at', 'created_at', 'updated_at', 'deleted_at',
  ],
}
const PAGE = 1000
const OVERLAP_MS = 60_000 // re-read a minute back so rows committed late aren't missed
const CHUNK = 200
const EPOCH = '1970-01-01T00:00:00.000Z'

type Row = Record<string, unknown>
type Queued = { tbl: SyncedTable; row_id: string; queued_at: string }

// Hermes' Date.parse can't read Postgres' microseconds, so trim to milliseconds.
const toMs = (ts: string) => Date.parse(ts.replace(/(\.\d{3})\d+/, '$1'))

const getMeta = async (db: SQLiteDatabase, key: string) =>
  (await db.getFirstAsync<{ value: string | null }>('select value from meta where key = ?', key))?.value ?? null
const setMeta = (db: SQLiteDatabase, key: string, value: string | null) =>
  db.runAsync('insert or replace into meta (key, value) values (?, ?)', key, value)

/** A different person signed in on this phone: start their ledger from scratch. */
async function claimForUser(db: SQLiteDatabase, userId: string) {
  const owner = await getMeta(db, 'user_id')
  if (owner === userId) return
  await db.withTransactionAsync(async () => {
    for (const tbl of SYNCED_TABLES) await db.runAsync(`delete from ${tbl}`)
    await db.runAsync('delete from outbox')
    await db.runAsync("delete from meta where key like 'cursor:%'")
    await setMeta(db, 'user_id', userId)
  })
  notifyTablesChanged(...SYNCED_TABLES)
}

function toRemote(tbl: SyncedTable, row: Row): Row {
  const out: Row = {}
  for (const col of COLUMNS[tbl]) out[col] = row[col]
  for (const col of BOOLEAN_COLUMNS[tbl]) out[col] = !!row[col]
  delete out.updated_at // the server sets it
  return out
}

const TIME_COLUMNS = new Set(['occurred_at', 'created_at', 'updated_at', 'deleted_at'])

function toLocal(tbl: SyncedTable, row: Row): unknown[] {
  return COLUMNS[tbl].map((col) => {
    const v = row[col]
    if (BOOLEAN_COLUMNS[tbl].includes(col)) return v ? 1 : 0
    // Store times in one format (…T12:00:00.000Z) so text sorting and month ranges line up.
    if (TIME_COLUMNS.has(col) && typeof v === 'string') return new Date(toMs(v)).toISOString()
    return v ?? null
  })
}

async function push(db: SQLiteDatabase) {
  const queued = await db.getAllAsync<Queued>('select * from outbox')
  for (const tbl of SYNCED_TABLES) {
    const items = queued.filter((q) => q.tbl === tbl)
    for (let i = 0; i < items.length; i += CHUNK) {
      const chunk = items.slice(i, i + CHUNK)
      const rows = await db.getAllAsync<Row>(
        `select * from ${tbl} where id in (${chunk.map(() => '?').join(',')})`,
        ...chunk.map((q) => q.row_id),
      )
      if (rows.length) {
        // Table name is dynamic, so the typed client can't check this payload.
        const { error } = await supabase.from(tbl).upsert(rows.map((r) => toRemote(tbl, r)) as never, { onConflict: 'id' })
        if (error) throw new Error(error.message)
      }
      // Only clear what we uploaded; an edit made meanwhile has a newer queued_at and stays.
      for (const q of chunk) {
        await db.runAsync('delete from outbox where tbl = ? and row_id = ? and queued_at = ?', tbl, q.row_id, q.queued_at)
      }
    }
  }
}

async function pull(db: SQLiteDatabase) {
  const touched = new Set<SyncedTable>()
  for (const tbl of SYNCED_TABLES) {
    const cursor = (await getMeta(db, `cursor:${tbl}`)) ?? EPOCH
    const since = new Date(Math.max(0, toMs(cursor) - OVERLAP_MS)).toISOString()
    let newest = cursor
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from(tbl)
        .select('*')
        .gt('updated_at', since)
        .order('updated_at')
        .order('id')
        .range(from, from + PAGE - 1)
      if (error) throw new Error(error.message)
      const rows = (data ?? []) as Row[]
      if (rows.length) {
        const pending = new Set(
          (await db.getAllAsync<{ row_id: string }>('select row_id from outbox where tbl = ?', tbl)).map((r) => r.row_id),
        )
        const cols = COLUMNS[tbl]
        const sql = `insert or replace into ${tbl} (${cols.join(',')}) values (${cols.map(() => '?').join(',')})`
        await db.withTransactionAsync(async () => {
          for (const row of rows) {
            if (pending.has(String(row.id))) continue
            await db.runAsync(sql, ...(toLocal(tbl, row) as (string | number | null)[]))
            touched.add(tbl)
          }
        })
        const last = String(rows[rows.length - 1].updated_at)
        if (toMs(last) > toMs(newest)) newest = last
      }
      if (rows.length < PAGE) break
    }
    if (newest !== cursor) await setMeta(db, `cursor:${tbl}`, newest)
  }
  if (touched.size) notifyTablesChanged(...touched)
}

// ---------------------------------------------------------------- React side

export type SyncState = {
  status: 'idle' | 'syncing' | 'offline' | 'error'
  pending: number
  lastSyncedAt: string | null
  error: string | null
  /** true once the first successful pull has filled this phone's ledger */
  ready: boolean
}

type SyncContextValue = SyncState & { syncNow: () => void }

const SyncContext = createContext<SyncContextValue>({
  status: 'idle',
  pending: 0,
  lastSyncedAt: null,
  error: null,
  ready: false,
  syncNow: () => {},
})
export const useSync = () => useContext(SyncContext)

const isNetworkError = (e: unknown) => /network|fetch|timed? ?out|offline/i.test(String((e as Error)?.message ?? e))

/** Keeps the phone's ledger in step with Supabase for the signed-in user. */
export function SyncProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const db = useSQLiteContext()
  const [state, setState] = useState<SyncState>({ status: 'idle', pending: 0, lastSyncedAt: null, error: null, ready: false })
  const running = useRef(false)
  const again = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const countPending = useCallback(
    async () => (await db.getFirstAsync<{ n: number }>('select count(*) as n from outbox'))?.n ?? 0,
    [db],
  )

  const run = useCallback(async () => {
    if (!userId) return
    if (running.current) {
      again.current = true
      return
    }
    running.current = true
    setState((s) => ({ ...s, status: 'syncing' }))
    try {
      do {
        again.current = false
        await claimForUser(db, userId)
        await push(db)
        await pull(db)
        // Repeating entries are created after a pull, so deletions made on other
        // devices are known first; anything new gets uploaded on the next pass.
        if (await generateDueEntries(db)) again.current = true
      } while (again.current)
      const at = new Date().toISOString()
      await setMeta(db, 'last_synced_at', at)
      setState({ status: 'idle', pending: await countPending(), lastSyncedAt: at, error: null, ready: true })
    } catch (e) {
      const message = String((e as Error)?.message ?? e)
      const hasData = !!(await db.getFirstAsync('select 1 from categories limit 1'))
      const pending = await countPending()
      setState((s) => ({ ...s, status: isNetworkError(e) ? 'offline' : 'error', error: message, pending, ready: s.ready || hasData }))
    } finally {
      running.current = false
    }
  }, [db, userId, countPending])

  // Local edits ask for a sync; bunch quick edits into one upload.
  const request = useCallback(() => {
    countPending().then((pending) => setState((s) => ({ ...s, pending })))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(run, 600)
  }, [run, countPending])

  useEffect(() => {
    setSyncHandler(request)
    return () => setSyncHandler(null)
  }, [request])

  // Show what's already on the phone straight away, then sync on open, on
  // returning to the app, and every minute while it's open.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      const owner = await getMeta(db, 'user_id')
      const last = await getMeta(db, 'last_synced_at')
      const hasData = owner === userId && !!(await db.getFirstAsync('select 1 from categories limit 1'))
      if (!cancelled) setState((s) => ({ ...s, ready: hasData, lastSyncedAt: owner === userId ? last : null }))
      run()
    })()
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run())
    const every = setInterval(run, 60_000)
    return () => {
      cancelled = true
      sub.remove()
      clearInterval(every)
    }
  }, [db, userId, run])

  return <SyncContext.Provider value={{ ...state, syncNow: run }}>{children}</SyncContext.Provider>
}
