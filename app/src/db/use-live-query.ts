import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'

import { onTablesChanged } from './events'
import type { SyncedTable } from './schema'

/**
 * Runs a read against the phone's database and re-runs it whenever one of
 * `tables` changes (a local edit or a sync). `key` identifies the query.
 */
export function useLiveQuery<T>(
  key: string,
  tables: SyncedTable[],
  read: (db: ReturnType<typeof useSQLiteContext>) => Promise<T>,
): { data: T | undefined; key: string } {
  const db = useSQLiteContext()
  const [state, setState] = useState<{ data: T | undefined; key: string }>({ data: undefined, key: '' })
  const [version, setVersion] = useState(0)

  useEffect(
    () =>
      onTablesChanged((changed) => {
        if (tables.some((t) => changed.has(t))) setVersion((v) => v + 1)
      }),
    [tables.join(',')], // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    let cancelled = false
    read(db).then((data) => {
      if (!cancelled) setState({ data, key })
    })
    return () => {
      cancelled = true
    }
  }, [db, key, version]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keep showing the previous result while a new key loads (no flicker when changing month).
  return state
}
