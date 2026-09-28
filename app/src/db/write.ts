import type { SQLiteDatabase } from 'expo-sqlite'

import { notifyTablesChanged } from './events'
import type { SyncedTable } from './schema'
import { requestSync } from './sync-signal'

// Every change is written to the phone first, queued in the outbox, then
// uploaded by the sync engine (sync.tsx). Deletes only set deleted_at so the
// deletion can reach other devices.

export const now = () => new Date().toISOString()

/** Mark a row as changed so the next sync uploads it. */
export async function queue(db: SQLiteDatabase, tbl: SyncedTable, id: string) {
  await db.runAsync('insert or replace into outbox (tbl, row_id, queued_at) values (?, ?, ?)', tbl, id, now())
}

/** Tell screens to refresh and ask for a sync soon. */
export function changed(...tables: SyncedTable[]) {
  notifyTablesChanged(...tables)
  requestSync()
}

/** Soft-delete one row (and queue it). */
export async function softDelete(db: SQLiteDatabase, tbl: SyncedTable, id: string) {
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync(`update ${tbl} set deleted_at = ?, updated_at = ? where id = ?`, t, t, id)
    await queue(db, tbl, id)
  })
  changed(tbl)
}
