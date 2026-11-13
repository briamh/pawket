import { useSQLiteContext } from 'expo-sqlite'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { useSync } from '@/db/sync'

import { newPups, spotCount, type Offer } from './levels'
import { BACKDROPS, cleanName, dogById, ITEMS, type BackdropId, type ItemId, type Outfit } from './pups'
import { useSession } from './session'
import { supabase } from './supabase'

// Biscuits, treats, the Paw Streak, your pups and level, what you own, and how
// the yard looks. Kept on the server (profiles, owned_items, owned_pups,
// wallets, day_marks) and cached
// on the phone so the yard looks right offline. Biscuits, treats and dog
// sitters only change through server functions.

export type PupStyle = 'sticker' | 'animated'

type YardData = {
  biscuits: number | null
  owned: string[] // bought items; free ones are always owned
  backdrop: BackdropId
  outfits: Partial<Record<string, Outfit>>
  style: PupStyle
  /** your own names for pups, by dog id */
  names: Partial<Record<string, string>>
  treats: number
  /** streak freezes held (max 2) */
  sitters: number
  streak: number
  /** how today counted for the streak, if it has */
  today: 'logged' | 'no_spend' | 'sitter' | null
  noSpendLeft: number
  /** hearts per pup, and the day it was last fed (YYYY-MM-DD) */
  friends: Partial<Record<string, Friend>>
  /** milestone pups earned (golden, beagle, …) */
  unlocked: string[]
  /** the pups you have (dog ids, oldest first), and the stage each is drawn at */
  pups: string[]
  stages: Partial<Record<string, number>>
  /** the pups out in the yard */
  yard: string[]
  /** your Pawket level, and yard spots bought with Biscuits */
  xp: number
  level: number
  boughtSpots: number
  /** level-up offers, picked ones included */
  offers: Offer[]
}

export type Friend = { hearts: number; last_fed: string | null }
export type FeedResult = { hearts: number; level: number; level_up: boolean }

/** What counting today paid out, for the celebration. */
/** A pup to celebrate: a milestone goal met, or one you chose at a level-up. */
export type Unlock = { dog: string; via: 'milestone' | 'pick'; inYard?: boolean }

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
  /** What the player calls this pup: their own name for it, or the pup's own. */
  nameOf: (dogId: string) => string
  /** Give a pup your own name. An empty name goes back to the pup's own. */
  setPupName: (dogId: string, name: string) => Promise<void>
  /** Pay out today's visits (safe to repeat). */
  claimVisits: () => Promise<void>
  /** Count today as a no-spend day (max 2 in 7 days). */
  markNoSpend: () => Promise<void>
  /** Today's reward, until the celebration is dismissed. */
  reward: DayReward | null
  dismissReward: () => void
  /** how many pups can be out at once */
  spots: number
  /** Choose who's out (only your pups, up to `spots`). */
  setYard: (dogs: string[]) => Promise<void>
  /** Choose a pup from a level-up offer, or null for 🦴 level × 20 when they're all yours already. */
  pickPup: (level: number, dog: string | null) => Promise<void>
  buySpot: () => Promise<void>
  /** milestone pups just earned, until their celebration is dismissed */
  newUnlocks: Unlock[]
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
  names: {},
  treats: 0,
  sitters: 0,
  streak: 0,
  today: null,
  noSpendLeft: 2,
  friends: {},
  unlocked: [],
  pups: [],
  stages: {},
  yard: [],
  xp: 0,
  level: 1,
  boughtSpots: 0,
  offers: [],
}
const FREE = new Set<string>([...ITEMS, ...BACKDROPS].filter((i) => i.price === 0).map((i) => i.id))

const YardContext = createContext<YardContextValue | null>(null)

export function useYard() {
  const value = useContext(YardContext)
  if (!value) throw new Error('useYard must be used inside YardProvider')
  return value
}

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/** Your pups and level, or null if offline. */
async function loadPups(userId: string) {
  const [pups, wallet, offers] = await Promise.all([
    supabase.from('owned_pups').select('dog, stage').order('created_at'),
    supabase.from('wallets').select('xp, level, bought_spots').eq('user_id', userId).maybeSingle(),
    supabase.from('level_offers').select('level, options, picked').order('level'),
  ])
  if (pups.error || wallet.error || offers.error || !wallet.data) return null
  return {
    pups: pups.data.map((p) => p.dog),
    stages: Object.fromEntries(pups.data.map((p) => [p.dog, p.stage])),
    xp: wallet.data.xp,
    level: wallet.data.level,
    boughtSpots: wallet.data.bought_spots,
    offers: offers.data,
  }
}

export function YardProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext()
  const session = useSession()
  const sync = useSync()
  const userId = session.status === 'ready' ? session.session.user.id : null
  const [data, setData] = useState<YardData>(EMPTY)
  const [reward, setReward] = useState<DayReward | null>(null)
  const [newUnlocks, setNewUnlocks] = useState<Unlock[]>([])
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
      const [profile, owned, wallet, friends, pups, unlocks] = await Promise.all([
        supabase.from('profiles').select('backdrop, outfits, pup_style, yard, pup_names').eq('id', userId).maybeSingle(),
        supabase.from('owned_items').select('item_id'),
        supabase.from('wallets').select('biscuits, kibble, sitters').eq('user_id', userId).maybeSingle(),
        supabase.from('friendships').select('dog, hearts, last_fed'),
        loadPups(userId),
        supabase.from('unlocks').select('key'),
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
        names: (profile.data?.pup_names as YardData['names']) ?? {},
        friends: Object.fromEntries((friends.data ?? []).map(({ dog, ...f }) => [dog, f])),
        unlocked: unlocks.data.map((u) => u.key),
        yard: profile.data?.yard ?? [],
        ...pups,
      })
    })()
    return () => {
      cancelled = true
    }
  }, [db, userId, cacheKey, update])

  // Your pups as they were before this server call (a ref, so addUnlocks stays stable for the sync effect).
  const pupsRef = useRef<string[]>([])
  useEffect(() => {
    pupsRef.current = data.pups
  }, [data.pups])

  // Newly earned milestone pups: remember them and queue their celebration,
  // unless a level-up pick already brought that pup home.
  const addUnlocks = useCallback(
    (keys: string[] | undefined) => {
      if (!keys?.length) return
      setData((d) => ({ ...d, unlocked: [...new Set([...d.unlocked, ...keys])] }))
      const fresh = newPups(keys, pupsRef.current)
      setNewUnlocks((n) => [...n, ...fresh.map((dog) => ({ dog, via: 'milestone' as const }))])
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

  // XP, levels and milestone pups can change whenever a day counts or a pup is fed.
  const refreshPups = useCallback(async () => {
    if (!userId) return
    const pups = await loadPups(userId)
    if (pups) update(pups)
  }, [userId, update])

  const claimVisits = useCallback(async () => {
    if (!userId) return
    const { data: biscuits, error } = await supabase.rpc('claim_visits', { p_tz: timeZone() })
    if (error) return
    update({ biscuits })
  }, [userId, update])

  // Entries logged offline count once they reach the server: pay visits, then the day.
  useEffect(() => {
    if (!userId || !sync.lastSyncedAt) return
    supabase
      .rpc('claim_visits', { p_tz: timeZone() })
      .then(() => supabase.rpc('claim_day', { p_tz: timeZone() }))
      .then(({ data: state, error }) => {
        if (!error && state) applyStreak(state as StreakState)
        refreshPups()
      })
    // +2 the first time income is logged each day
    supabase.rpc('claim_income', { p_tz: timeZone() }).then(({ data: biscuits }) => {
      if (biscuits == null) return
      update({ biscuits })
      setNotice('Income logged! 🦴 +2')
    })
  }, [userId, sync.lastSyncedAt, update, applyStreak, refreshPups])

  const value = useMemo<YardContextValue>(() => {
    const owns = (id: string) => FREE.has(id) || data.owned.includes(id)
    // Profile changes show straight away and roll back if the server says no.
    const saveProfile = async (patch: Partial<YardData>, row: { backdrop?: string; outfits?: YardData['outfits']; pup_style?: string; pup_names?: YardData['names'] }) => {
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
      spots: spotCount(data.level, data.boughtSpots),
      setYard: async (dogs) => {
        const before = data.yard
        update({ yard: dogs })
        const { data: yard, error } = await supabase.rpc('set_yard', { p_dogs: dogs })
        if (error) {
          update({ yard: before })
          throw new Error(/only/.test(error.message) ? 'No free spots' : "Couldn't save. Check your connection.")
        }
        update({ yard })
      },
      pickPup: async (level, dog) => {
        const { data: result, error } = await supabase.rpc('pick_pup', { p_level: level, p_dog: dog })
        if (error) {
          if (/already picked/.test(error.message)) throw new Error('Already chosen')
          if (/already yours/.test(error.message)) throw new Error('You already have this pup')
          throw new Error("Couldn't save. Check your connection.")
        }
        const r = result as { dog?: string; in_yard?: boolean; biscuits?: number }
        const offers = data.offers.map((o) => (o.level === level ? { ...o, picked: dog ?? 'biscuits' } : o))
        if (r.dog) {
          update({ offers, pups: [...data.pups, r.dog], yard: r.in_yard ? [...data.yard, r.dog] : data.yard })
          setNewUnlocks((n) => [...n, { dog: r.dog!, via: 'pick', inYard: r.in_yard }])
        } else update({ offers, biscuits: r.biscuits ?? data.biscuits })
        refreshPups()
      },
      buySpot: async () => {
        const { data: result, error } = await supabase.rpc('buy_spot')
        if (error) {
          if (/not enough/.test(error.message)) throw new Error('Not enough Biscuits')
          if (/all spots/.test(error.message)) throw new Error('All spots bought')
          throw new Error("Couldn't buy it. Check your connection.")
        }
        const r = result as { biscuits: number; bought_spots: number }
        update({ biscuits: r.biscuits, boughtSpots: r.bought_spots })
      },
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
        refreshPups()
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
        refreshPups()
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
      nameOf: (dogId) => data.names[dogId] ?? dogById(dogId).name,
      setPupName: (dogId, name) => {
        const { [dogId]: _old, ...rest } = data.names
        const names = cleanName(name) ? { ...rest, [dogId]: cleanName(name) } : rest
        return saveProfile({ names }, { pup_names: names })
      },
    }
  }, [data, reward, newUnlocks, notice, userId, update, claimVisits, applyStreak, addUnlocks, refreshPups])

  return <YardContext.Provider value={value}>{children}</YardContext.Provider>
}
