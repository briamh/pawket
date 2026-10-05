import { useSQLiteContext } from 'expo-sqlite'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useSync } from '@/db/sync'

import { toDay } from './dates'
import { BACKDROPS, dogsForDay, ITEMS, type BackdropId, type Dog, type ItemId, type Outfit } from './pups'
import { useSession } from './session'
import { supabase } from './supabase'

// Biscuits, treats, the Paw Streak, what you own, and how the yard looks.
// Kept on the server (profiles, owned_items, wallets, day_marks) and cached
// on the phone so the yard looks right offline. Biscuits, treats and dog
// sitters only change through server functions.

export type PupStyle = 'sticker' | 'animated'

type YardData = {
  biscuits: number | null
  owned: string[] // bought items; free ones are always owned
  backdrop: BackdropId
  outfits: Partial<Record<string, Outfit>>
  style: PupStyle
  treats: number
  /** streak freezes held (max 2) */
  sitters: number
  streak: number
  /** how today counted for the streak, if it has */
  today: 'logged' | 'no_spend' | 'sitter' | null
  noSpendLeft: number
  /** hearts per pup, and the day it was last fed (YYYY-MM-DD) */
  friends: Partial<Record<string, Friend>>
  /** pups that have visited at least once, and those met before today */
  met: string[]
  metBefore: string[]
  /** milestone pups earned (golden, beagle, …), and those earned before today */
  unlocked: string[]
  unlockedBefore: string[]
}

export type Friend = { hearts: number; last_fed: string | null }
export type FeedResult = { hearts: number; level: number; level_up: boolean }

/** What counting today paid out, for the celebration. */
export type DayReward = { streak: number; slot: number; treats: number; biscuits: number; sitter: boolean }

type StreakState = Pick<YardData, 'biscuits' | 'treats' | 'sitters' | 'streak' | 'today'> & {
  no_spend_left: number
  paid: DayReward | null
  unlocked: string[]
}

type YardContextValue = YardData & {
  owns: (id: string) => boolean
  buy: (id: ItemId | BackdropId | 'sitter' | 'treat') => Promise<void>
  /** Give a visiting pup a treat (once a day each). */
  feed: (dogId: string) => Promise<FeedResult>
  /** Pat a visiting pup: +1 Biscuit for the first pat each day. True if it paid. */
  pet: (dogId: string) => Promise<boolean>
  setBackdrop: (id: BackdropId) => Promise<void>
  setOutfit: (dogId: string, outfit: Outfit) => Promise<void>
  setStyle: (style: PupStyle) => Promise<void>
  /** Pay out today's visits (safe to repeat). */
  claimVisits: () => Promise<void>
  /** Count today as a no-spend day (max 2 in 7 days). */
  markNoSpend: () => Promise<void>
  /** Today's reward, until the celebration is dismissed. */
  reward: DayReward | null
  dismissReward: () => void
  /** today's visitors in arrival order (the first three come) */
  dogsToday: Dog[]
  /** milestone pups just earned, until their celebration is dismissed */
  newUnlocks: string[]
  dismissUnlock: () => void
  /** a small reward to mention in the yard (income logged today), until shown */
  notice: string | null
  clearNotice: () => void
}

const EMPTY: YardData = {
  biscuits: null,
  owned: [],
  backdrop: 'garden',
  outfits: {},
  style: 'sticker',
  treats: 0,
  sitters: 0,
  streak: 0,
  today: null,
  noSpendLeft: 2,
  friends: {},
  met: [],
  metBefore: [],
  unlocked: [],
  unlockedBefore: [],
}
const FREE = new Set<string>([...ITEMS, ...BACKDROPS].filter((i) => i.price === 0).map((i) => i.id))

const YardContext = createContext<YardContextValue | null>(null)

export function useYard() {
  const value = useContext(YardContext)
  if (!value) throw new Error('useYard must be used inside YardProvider')
  return value
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

// The server records which pup came for each visit, in the app's arrival order.
const visitArgs = (dogsKey: string) => ({ p_tz: timeZone(), p_dogs: dogsKey ? dogsKey.split(',') : [] })

/** Pups that have visited (ever, and before today), or null if offline. */
async function metDogs() {
  const { data, error } = await supabase.from('pup_visits').select('dog, day').not('dog', 'is', null)
  if (error) return null
  const today = toDay(new Date())
  const dogs = (rows: typeof data) => [...new Set(rows.map((v) => v.dog as string))]
  return { met: dogs(data), metBefore: dogs(data.filter((v) => v.day < today)) }
}

export function YardProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext()
  const session = useSession()
  const sync = useSync()
  const userId = session.status === 'ready' ? session.session.user.id : null
  const [data, setData] = useState<YardData>(EMPTY)
  const [reward, setReward] = useState<DayReward | null>(null)
  const [newUnlocks, setNewUnlocks] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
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
      const [profile, owned, wallet, friends, visits, unlocks] = await Promise.all([
        supabase.from('profiles').select('backdrop, outfits, pup_style').eq('id', userId).maybeSingle(),
        supabase.from('owned_items').select('item_id'),
        supabase.from('wallets').select('biscuits, kibble, sitters').eq('user_id', userId).maybeSingle(),
        supabase.from('friendships').select('dog, hearts, last_fed'),
        metDogs(),
        supabase.from('unlocks').select('key, created_at'),
      ])
      if (cancelled || profile.error || owned.error || wallet.error || friends.error || unlocks.error) return
      update({
        biscuits: wallet.data?.biscuits ?? null,
        treats: wallet.data?.kibble ?? 0,
        sitters: wallet.data?.sitters ?? 0,
        owned: (owned.data ?? []).map((o) => o.item_id),
        backdrop: (profile.data?.backdrop as BackdropId) ?? 'garden',
        outfits: (profile.data?.outfits as YardData['outfits']) ?? {},
        style: (profile.data?.pup_style as PupStyle) ?? 'sticker',
        friends: Object.fromEntries((friends.data ?? []).map(({ dog, ...f }) => [dog, f])),
        unlocked: unlocks.data.map((u) => u.key),
        // a pup earned today starts visiting tomorrow, so today's visitors never reshuffle
        unlockedBefore: unlocks.data.filter((u) => toDay(new Date(u.created_at)) < toDay(new Date())).map((u) => u.key),
        ...visits,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [db, userId, cacheKey, update])

  // Newly earned milestone pups: remember them and queue their celebration.
  const addUnlocks = useCallback(
    (keys: string[] | undefined) => {
      if (!keys?.length) return
      setData((d) => ({ ...d, unlocked: [...new Set([...d.unlocked, ...keys])] }))
      setNewUnlocks((n) => [...n, ...keys])
    },
    [],
  )

  const applyStreak = useCallback(
    ({ no_spend_left, paid, unlocked, ...rest }: StreakState) => {
      update({ ...rest, noSpendLeft: no_spend_left })
      if (paid) setReward(paid)
      addUnlocks(unlocked)
    },
    [update, addUnlocks],
  )

  // Today's pups. Keyed by strings so the list only changes when the facts do.
  const day = toDay(new Date())
  const unlockedKey = data.unlockedBefore.join(',')
  const metBeforeKey = data.metBefore.join(',')
  const dogsToday = useMemo(() => {
    if (!userId) return []
    const unlocked = unlockedKey ? unlockedKey.split(',') : []
    const metBefore = metBeforeKey.split(',')
    return dogsForDay(userId, day, unlocked, unlocked.filter((k) => !metBefore.includes(k)))
  }, [userId, day, unlockedKey, metBeforeKey])
  const dogsKey = dogsToday.map((d) => d.id).join(',')

  const claimVisits = useCallback(async () => {
    if (!userId) return
    const { data: biscuits, error } = await supabase.rpc('claim_visits', visitArgs(dogsKey))
    if (error) return
    update({ biscuits, ...(await metDogs()) })
  }, [userId, dogsKey, update])

  // Entries logged offline count once they reach the server: pay visits, then the day.
  useEffect(() => {
    if (!userId || !sync.lastSyncedAt) return
    supabase
      .rpc('claim_visits', visitArgs(dogsKey))
      .then(() => Promise.all([supabase.rpc('claim_day', { p_tz: timeZone() }), metDogs()]))
      .then(([{ data: state, error }, met]) => {
        if (met) update(met)
        if (!error && state) applyStreak(state as StreakState)
      })
    // +2 the first time income is logged each day
    supabase.rpc('claim_income', { p_tz: timeZone() }).then(({ data: biscuits }) => {
      if (biscuits == null) return
      update({ biscuits })
      setNotice('Income logged! 🦴 +2')
    })
  }, [userId, sync.lastSyncedAt, dogsKey, update, applyStreak])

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
      reward,
      dismissReward: () => setReward(null),
      dogsToday,
      newUnlocks,
      dismissUnlock: () => setNewUnlocks((n) => n.slice(1)),
      notice,
      clearNotice: () => setNotice(null),
      pet: async (dogId) => {
        const { data: biscuits } = await supabase.rpc('pet_pup', { p_dog: dogId, p_tz: timeZone() })
        if (biscuits == null) return false
        update({ biscuits })
        return true
      },
      markNoSpend: async () => {
        const { data: state, error } = await supabase.rpc('mark_no_spend', { p_tz: timeZone() })
        if (error) throw new Error(/limit/.test(error.message) ? 'Only 2 no-spend days a week' : "Couldn't save. Check your connection.")
        applyStreak(state as StreakState)
      },
      feed: async (dogId) => {
        const { data: result, error } = await supabase.rpc('feed_pup', { p_dog: dogId, p_tz: timeZone() })
        if (error) {
          if (/no treats/.test(error.message)) throw new Error('No treats left')
          if (/already fed/.test(error.message)) throw new Error('Already fed today — come back tomorrow!')
          if (/not visiting/.test(error.message)) throw new Error('Still arriving… try again in a moment')
          throw new Error("Couldn't feed. Check your connection.")
        }
        const r = result as FeedResult & { treats: number; biscuits: number; last_fed: string; unlocked: string[] }
        update({ treats: r.treats, biscuits: r.biscuits, friends: { ...data.friends, [dogId]: { hearts: r.hearts, last_fed: r.last_fed } } })
        addUnlocks(r.unlocked)
        return r
      },
      buy: async (id) => {
        const { data: biscuits, error } = await supabase.rpc('buy_item', { p_item: id })
        if (error) {
          if (/not enough/.test(error.message)) throw new Error('Not enough Biscuits')
          if (/2 dog sitters/.test(error.message)) throw new Error('You already have 2 dog sitters')
          throw new Error("Couldn't buy it. Check your connection.")
        }
        update(
          id === 'sitter'
            ? { biscuits, sitters: data.sitters + 1 }
            : id === 'treat'
              ? { biscuits, treats: data.treats + 1 }
              : { biscuits, owned: [...data.owned, id] },
        )
      },
      setBackdrop: (backdrop) => saveProfile({ backdrop }, { backdrop }),
      setOutfit: (dogId, outfit) => {
        const outfits = { ...data.outfits, [dogId]: outfit }
        return saveProfile({ outfits }, { outfits })
      },
      setStyle: (style) => saveProfile({ style }, { pup_style: style }),
    }
  }, [data, reward, newUnlocks, notice, dogsToday, userId, update, claimVisits, applyStreak, addUnlocks])

  return <YardContext.Provider value={value}>{children}</YardContext.Provider>
}
