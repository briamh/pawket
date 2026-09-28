import { randomUUID } from 'expo-crypto'
import type { SQLiteDatabase } from 'expo-sqlite'

import { notifyTablesChanged } from './events'
import type { SyncedTable } from './schema'
import { requestSync } from './sync-signal'
import type { Account, Book, Category, EntryRow, EntryType } from './types'

// Every change is written to the phone first, queued in the outbox, then
// uploaded by the sync engine (sync.tsx). Deletes only set deleted_at so the
// deletion can reach other devices.

const now = () => new Date().toISOString()

async function queue(db: SQLiteDatabase, tbl: SyncedTable, id: string) {
  await db.runAsync('insert or replace into outbox (tbl, row_id, queued_at) values (?, ?, ?)', tbl, id, now())
}

function changed(...tables: SyncedTable[]) {
  notifyTablesChanged(...tables)
  requestSync()
}

// ---------------------------------------------------------------- reads

export const getDefaultBook = (db: SQLiteDatabase) =>
  db.getFirstAsync<Book>('select * from books where deleted_at is null order by is_default desc, created_at limit 1')

export const listAccounts = (db: SQLiteDatabase) =>
  db.getAllAsync<Account>('select * from accounts where deleted_at is null and archived = 0 order by sort_order, name')

export const listCategories = (db: SQLiteDatabase, type: EntryType, { includeHidden = false } = {}) =>
  db.getAllAsync<Category>(
    `select * from categories where deleted_at is null and type = ? ${includeHidden ? '' : 'and hidden = 0'} order by sort_order, name`,
    type,
  )

export const getCategory = (db: SQLiteDatabase, id: string) =>
  db.getFirstAsync<Category>('select * from categories where id = ?', id)

export const getEntry = (db: SQLiteDatabase, id: string) =>
  db.getFirstAsync<EntryRow>(
    `select e.*, c.name as category_name, c.icon as category_icon, c.tint as category_tint
     from entries e join categories c on c.id = e.category_id where e.id = ?`,
    id,
  )

/** Entries in a calendar month (local time), newest first. */
export function listEntriesForMonth(db: SQLiteDatabase, year: number, month: number) {
  const from = new Date(year, month, 1).toISOString()
  const to = new Date(year, month + 1, 1).toISOString()
  return db.getAllAsync<EntryRow>(
    `select e.*, c.name as category_name, c.icon as category_icon, c.tint as category_tint
     from entries e join categories c on c.id = e.category_id
     where e.deleted_at is null and e.occurred_at >= ? and e.occurred_at < ?
     order by e.occurred_at desc, e.created_at desc`,
    from,
    to,
  )
}

// ---------------------------------------------------------------- entries

export type EntryInput = {
  type: EntryType
  categoryId: string
  accountId: string | null
  amountCents: number
  note: string
  occurredAt: string
}

export async function createEntry(db: SQLiteDatabase, userId: string, input: EntryInput) {
  const book = await getDefaultBook(db)
  if (!book) throw new Error('Your ledger is still loading. Try again in a moment.')
  const id = randomUUID()
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `insert into entries (id, user_id, book_id, category_id, account_id, type, amount_cents, note, occurred_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      userId,
      book.id,
      input.categoryId,
      input.accountId,
      input.type,
      input.amountCents,
      input.note.trim(),
      input.occurredAt,
      t,
      t,
    )
    await queue(db, 'entries', id)
  })
  changed('entries')
  return id
}

export async function updateEntry(db: SQLiteDatabase, id: string, input: EntryInput) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `update entries set type = ?, category_id = ?, account_id = ?, amount_cents = ?, note = ?, occurred_at = ?, updated_at = ?
       where id = ?`,
      input.type,
      input.categoryId,
      input.accountId,
      input.amountCents,
      input.note.trim(),
      input.occurredAt,
      now(),
      id,
    )
    await queue(db, 'entries', id)
  })
  changed('entries')
}

export async function deleteEntry(db: SQLiteDatabase, id: string) {
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync('update entries set deleted_at = ?, updated_at = ? where id = ?', t, t, id)
    await queue(db, 'entries', id)
  })
  changed('entries')
}

// ---------------------------------------------------------------- categories

export type CategoryInput = { type: EntryType; name: string; icon: string; tint: string }

export async function createCategory(db: SQLiteDatabase, userId: string, input: CategoryInput) {
  const id = randomUUID()
  const t = now()
  const last = await db.getFirstAsync<{ n: number | null }>(
    'select max(sort_order) as n from categories where type = ? and deleted_at is null',
    input.type,
  )
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `insert into categories (id, user_id, type, key, name, icon, tint, sort_order, hidden, created_at, updated_at)
       values (?, ?, ?, null, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      userId,
      input.type,
      input.name.trim(),
      input.icon,
      input.tint,
      (last?.n ?? -1) + 1,
      t,
      t,
    )
    await queue(db, 'categories', id)
  })
  changed('categories')
  return id
}

export async function updateCategory(db: SQLiteDatabase, id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'tint' | 'hidden'>>) {
  const current = await getCategory(db, id)
  if (!current) return
  const next = { ...current, ...patch }
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'update categories set name = ?, icon = ?, tint = ?, hidden = ?, updated_at = ? where id = ?',
      next.name.trim(),
      next.icon,
      next.tint,
      next.hidden,
      now(),
      id,
    )
    await queue(db, 'categories', id)
  })
  changed('categories', 'entries')
}

/** Swap a category with its neighbour in the list (direction -1 = up, 1 = down). */
export async function moveCategory(db: SQLiteDatabase, id: string, direction: -1 | 1) {
  const cat = await getCategory(db, id)
  if (!cat) return
  const list = await listCategories(db, cat.type, { includeHidden: true })
  const i = list.findIndex((c) => c.id === id)
  const j = i + direction
  if (i < 0 || j < 0 || j >= list.length) return
  // Renumber the whole list so orders stay unique even if they had gaps or ties.
  const order = list.map((c) => c.id)
  ;[order[i], order[j]] = [order[j], order[i]]
  const t = now()
  await db.withTransactionAsync(async () => {
    for (const [index, cid] of order.entries()) {
      const before = list.find((c) => c.id === cid)
      if (before?.sort_order === index) continue
      await db.runAsync('update categories set sort_order = ?, updated_at = ? where id = ?', index, t, cid)
      await queue(db, 'categories', cid)
    }
  })
  changed('categories')
}
