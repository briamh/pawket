import type { SyncedTable } from './schema'

// Tiny "these tables changed" signal so screens re-read after local edits or a sync.
type Listener = (tables: Set<SyncedTable>) => void
const listeners = new Set<Listener>()

export function onTablesChanged(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyTablesChanged(...tables: SyncedTable[]) {
  const set = new Set(tables)
  listeners.forEach((l) => l(set))
}
