import { useCallback, useEffect, useState } from 'react'

import type { Tables } from './database.types'
import { useSession } from './session'
import { supabase } from './supabase'

type Result<T> = { data: T | null; loading: boolean; error: string | null; reload: () => void }

// Small fetch-on-mount helper for Phase 1; offline sync (PowerSync) replaces this in the ledger step.
function useQuery<T>(run: () => PromiseLike<{ data: T | null; error: { message: string } | null }>, deps: unknown[]): Result<T> {
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])
  const key = JSON.stringify([...deps, tick])
  // Results remember which request they answer, so "loading" is simply "no answer for this key yet".
  const [result, setResult] = useState<{ key: string; data: T | null; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.resolve(run()).then(({ data, error }) => {
      if (!cancelled) setResult({ key, data, error: error?.message ?? null })
    })
    return () => {
      cancelled = true
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const fresh = result?.key === key
  return { data: result?.data ?? null, loading: !fresh, error: fresh ? result.error : null, reload }
}

export function useWallet() {
  const s = useSession()
  const userId = s.status === 'ready' ? s.session.user.id : null
  return useQuery<Tables<'wallets'> | null>(
    () => (userId ? supabase.from('wallets').select('*').eq('user_id', userId).maybeSingle() : Promise.resolve({ data: null, error: null })),
    [userId],
  )
}

export function useCategories() {
  const s = useSession()
  const userId = s.status === 'ready' ? s.session.user.id : null
  return useQuery<Tables<'categories'>[]>(
    () =>
      userId
        ? supabase.from('categories').select('*').eq('hidden', false).order('type').order('sort_order')
        : Promise.resolve({ data: null, error: null }),
    [userId],
  )
}
