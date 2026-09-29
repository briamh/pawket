import { useSQLiteContext } from 'expo-sqlite'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useSync } from '@/db/sync'

import { ITEMS, BACKDROPS, type BackdropId, type ItemId, type Outfit } from './pups'
import { useSession } from './session'
import { supabase } from './supabase'

// Biscuits, what you own, and how the yard looks. Kept on the server
// (profiles, owned_items, wallets) and cached on the phone so the yard
// looks right offline. Biscuits only change through server functions.

export type PupStyle = 'sticker' | 'animated'

type YardData = {
  biscuits: number | null
  owned: string[] // bought items; free ones are always owned
  backdrop: BackdropId
  outfits: Partial<Record<string, Outfit>>
  style: PupStyle
}

type YardContextValue = YardData & {
  owns: (id: string) => boolean
  buy: (id: ItemId | BackdropId) => Promise<void>
  setBackdrop: (id: BackdropId) => Promise<void>
  setOutfit: (dogId: string, outfit: Outfit) => Promise<void>
  setStyle: (style: PupStyle) => Promise<void>
  /** Pay out today's visits (safe to repeat). */
  claimVisits: () => Promise<void>
}

const EMPTY: YardData = { biscuits: null, owned: [], backdrop: 'garden', outfits: {}, style: 'sticker' }
const FREE = new Set<string>([...ITEMS, ...BACKDROPS].filter((i) => i.price === 0).map((i) => i.id))

const YardContext = createContext<YardContextValue | null>(null)

export function useYard() {
  const value = useContext(YardContext)
  if (!value) throw new Error('useYard must be used inside YardProvider')
  return value
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function YardProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext()
  const session = useSession()
  const sync = useSync()
  const userId = session.status === 'ready' ? session.session.user.id : null
  const [data, setData] = useState<YardData>(EMPTY)
  const cacheKey = `yard:${userId}`

  const update = useCallback(
    (patch: Partial<YardData>) =>
      setData((d) => {
        const next = { ...d, ...patch }
        db.runAsync('insert or replace into meta (key, value) values (?, ?)', cacheKey, JSON.stringify(next))
        return next
      }),
    [db, cacheKey],
  )

  // Cached copy first, then the server's.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    ;(async () => {
      const cached = await db.getFirstAsync<{ value: string }>('select value from meta where key = ?', cacheKey)
      if (cached && !cancelled) setData({ ...EMPTY, ...JSON.parse(cached.value) })
      const [profile, owned, wallet] = await Promise.all([
        supabase.from('profiles').select('backdrop, outfits, pup_style').eq('id', userId).maybeSingle(),
        supabase.from('owned_items').select('item_id'),
        supabase.from('wallets').select('biscuits').eq('user_id', userId).maybeSingle(),
      ])
      if (cancelled || profile.error || owned.error || wallet.error) return
      update({
        biscuits: wallet.data?.biscuits ?? null,
        owned: (owned.data ?? []).map((o) => o.item_id),
        backdrop: (profile.data?.backdrop as BackdropId) ?? 'garden',
        outfits: (profile.data?.outfits as YardData['outfits']) ?? {},
        style: (profile.data?.pup_style as PupStyle) ?? 'sticker',
      })
    })()
    return () => {
      cancelled = true
    }
  }, [db, userId, cacheKey, update])

  const claimVisits = useCallback(async () => {
    if (!userId) return
    const { data: biscuits, error } = await supabase.rpc('claim_visits', { p_tz: timeZone() })
    if (!error) update({ biscuits })
  }, [userId, update])

  // Visits logged offline are paid once their entries reach the server.
  useEffect(() => {
    if (!userId || !sync.lastSyncedAt) return
    supabase.rpc('claim_visits', { p_tz: timeZone() }).then(({ data: biscuits, error }) => {
      if (!error) update({ biscuits })
    })
  }, [userId, sync.lastSyncedAt, update])

  const value = useMemo<YardContextValue>(() => {
    const owns = (id: string) => FREE.has(id) || data.owned.includes(id)
    // Profile changes show straight away and roll back if the server says no.
    const saveProfile = async (patch: Partial<YardData>, row: { backdrop?: string; outfits?: YardData['outfits']; pup_style?: string }) => {
      if (!userId) throw new Error('Still signing in')
      const before = data
      update(patch)
      const { error } = await supabase.from('profiles').update(row).eq('id', userId)
      if (error) {
        update(before)
        throw new Error("Couldn't save. Check your connection.")
      }
    }
    return {
      ...data,
      owns,
      claimVisits,
      buy: async (id) => {
        const { data: biscuits, error } = await supabase.rpc('buy_item', { p_item: id })
        if (error) throw new Error(/not enough/.test(error.message) ? 'Not enough Biscuits' : "Couldn't buy it. Check your connection.")
        update({ biscuits, owned: [...data.owned, id] })
      },
      setBackdrop: (backdrop) => saveProfile({ backdrop }, { backdrop }),
      setOutfit: (dogId, outfit) => {
        const outfits = { ...data.outfits, [dogId]: outfit }
        return saveProfile({ outfits }, { outfits })
      },
      setStyle: (style) => saveProfile({ style }, { pup_style: style }),
    }
  }, [data, userId, update, claimVisits])

  return <YardContext.Provider value={value}>{children}</YardContext.Provider>
}
