import type { DogId } from './art'

// The pups, and the things you can buy for them and their yard.
// Prices must match public.shop_items (supabase/migrations/20260929120000_yard.sql),
// which is what the server actually charges.

export type Dog = {
  id: DogId
  name: string
  breed: string
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Legendary'
  /** yard width in points */
  width: number
  lines: string[]
  /** milestone pups: how to earn them (the server checks, in _check_unlocks) */
  unlock?: string
}

export const DOGS: Dog[] = [
  {
    id: 'samoyed',
    name: 'Mochi',
    breed: 'Samoyed',
    rarity: 'Common',
    width: 118,
    lines: [
      'Every cloud has a fluffy lining… and a budget!',
      'I rolled in the flowers. Worth it.',
      'You logged today? Best human ever.',
    ],
  },
  {
    id: 'pug',
    name: 'Bean',
    breed: 'Pug',
    rarity: 'Common',
    width: 112,
    lines: [
      'I wrote down what you spent. Neatly! Mostly.',
      'Receipts are just treasure maps, really.',
      'Snack budget: 40% remaining. I checked.',
    ],
  },
  {
    id: 'shiba',
    name: 'Biscuit',
    breed: 'Shiba Inu',
    rarity: 'Uncommon',
    width: 116,
    lines: [
      'I saved a treat for later. Very proud of myself.',
      'Much budget. Very wow.',
      'Sunbathing is free. Highly recommend.',
    ],
  },
  {
    id: 'corgi',
    name: 'Waffles',
    breed: 'Corgi',
    rarity: 'Uncommon',
    width: 120,
    lines: [
      'Found a coin pouch! Is it yours? …Can I keep it?',
      'Short legs, long-term savings.',
      'Zoomies are my cardio. And my budget is my strength.',
    ],
  },
  {
    id: 'pomeranian',
    name: 'Pudding',
    breed: 'Pomeranian',
    rarity: 'Rare',
    width: 108,
    lines: [
      'Tiny spends add up to big fluff!',
      'Do you like my bow? It was on sale.',
      'I am 90% fluff and 10% financial wisdom.',
    ],
  },
  {
    id: 'dachshund',
    name: 'Noodle',
    breed: 'Dachshund',
    rarity: 'Rare',
    width: 136,
    lines: [
      'Long walks are free. Just saying.',
      'I stretch my budget like I stretch my body.',
      'Bonjour! Have you logged your croissant?',
    ],
  },
  {
    id: 'husky',
    name: 'Sesame',
    breed: 'Alaskan Husky',
    rarity: 'Rare',
    width: 124,
    lines: [
      'AWOOO! That means “nice budgeting” in husky.',
      'I pull sleds. You pull your weight. Teamwork!',
      'Cold nose, warm heart, full savings jar.',
    ],
  },
]

/** Milestone pups: they join the daily visits once earned. */
export const MILESTONE_DOGS: Dog[] = [
  {
    id: 'golden',
    name: 'Honey',
    breed: 'Golden Retriever',
    rarity: 'Uncommon',
    width: 124,
    unlock: 'Keep a 7-day Paw Streak',
    lines: [
      'Seven days in a row? I fetched you a gold star!',
      'Good habits are my favourite toy.',
      'I would bring you the whole budget if I could carry it.',
    ],
  },
  {
    id: 'beagle',
    name: 'Scout',
    breed: 'Beagle',
    rarity: 'Common',
    width: 120,
    unlock: 'Log 50 entries',
    lines: [
      'I sniffed out every receipt. Fifty of them!',
      'My nose says… you spent a little on snacks.',
      'Adventure budget: packed and ready.',
    ],
  },
  {
    id: 'frenchie',
    name: 'Baguette',
    breed: 'French Bulldog',
    rarity: 'Rare',
    width: 104,
    unlock: 'Finish a month under your budget',
    lines: [
      'Under budget? Très magnifique.',
      'I only spend on the finer things. Like naps.',
      'A penny saved is a croissant earned.',
    ],
  },
  {
    id: 'poodle',
    name: 'Bonbon',
    breed: 'Toy Poodle',
    rarity: 'Rare',
    width: 112,
    unlock: 'Make 3 pups friendship level 3',
    lines: [
      'Your friends told me all about you!',
      'Curly fur, tidy finances.',
      'Friendship is the best investment, darling.',
    ],
  },
  {
    id: 'bernese',
    name: 'Maple',
    breed: 'Bernese Mountain Dog',
    rarity: 'Legendary',
    width: 128,
    unlock: 'Keep a 30-day Paw Streak',
    lines: [
      'Thirty days! I climbed a whole mountain to see you.',
      'Slow and steady fills the savings jar.',
      'I am big, fluffy and extremely proud of you.',
    ],
  },
]

export const ALL_DOGS = [...DOGS, ...MILESTONE_DOGS]
export const dogById = (id: string) => ALL_DOGS.find((d) => d.id === id) ?? DOGS[0]

export type Slot = 'head' | 'eyes' | 'neck'
export type ItemId = 'sunglasses' | 'partyhat' | 'beanie' | 'flowercrown' | 'bowtie' | 'scarf' | 'wizardhat' | 'crown'
export type Outfit = Partial<Record<Slot, ItemId>>

export const ITEMS: { id: ItemId; label: string; slot: Slot; price: number }[] = [
  { id: 'sunglasses', label: 'Cool Shades', slot: 'eyes', price: 0 },
  { id: 'partyhat', label: 'Party Hat', slot: 'head', price: 0 },
  { id: 'beanie', label: 'Pom Beanie', slot: 'head', price: 0 },
  { id: 'flowercrown', label: 'Flower Crown', slot: 'head', price: 0 },
  { id: 'bowtie', label: 'Polka Bow Tie', slot: 'neck', price: 0 },
  { id: 'scarf', label: 'Cozy Scarf', slot: 'neck', price: 0 },
  { id: 'wizardhat', label: 'Wizard Hat', slot: 'head', price: 250 },
  { id: 'crown', label: 'Royal Crown', slot: 'head', price: 400 },
]

export type BackdropId = 'garden' | 'beach' | 'sakura' | 'snow'

// Sky colours sampled from each painting so the painted sky blends into it.
export const BACKDROPS: {
  id: BackdropId
  name: string
  blurb: string
  art: 'garden_wide_fg' | 'beach_fg' | 'sakura_fg' | 'snow_fg'
  price: number
  sky: [string, string, string, string]
  weather: 'snow' | 'petals' | null
}[] = [
  {
    id: 'garden',
    name: 'Backyard Garden',
    blurb: 'Dog house, lily pond and a tree swing.',
    art: 'garden_wide_fg',
    price: 0,
    sky: ['#a7d7fd', '#bfe4fe', '#d9ecf6', '#edf1e7'],
    weather: null,
  },
  {
    id: 'beach',
    name: 'Sunny Beach',
    blurb: 'Tide pools, a beach hut and a hammock.',
    art: 'beach_fg',
    price: 150,
    sky: ['#81c0fd', '#9fd3fd', '#bde8f9', '#d7f1fa'],
    weather: null,
  },
  {
    id: 'sakura',
    name: 'Cherry Blossom Park',
    blurb: 'Red bridge, lanterns and drifting petals.',
    art: 'sakura_fg',
    price: 300,
    sky: ['#abd7ff', '#c1e3ff', '#deeaf4', '#eeefe7'],
    weather: 'petals',
  },
  {
    id: 'snow',
    name: 'Snowy Park',
    blurb: 'Frozen pond, a snowman and twinkly pine.',
    art: 'snow_fg',
    price: 450,
    sky: ['#a8d6fd', '#bde1fe', '#d1ecfc', '#deebf9'],
    weather: 'snow',
  },
]

export const backdropById = (id: string) => BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0]

export const MAX_DAILY_VISITS = 3

// Hearts needed for friendship levels 1–5. Must match public._level on the server.
/** A name the player types for a pup: tidy spaces, 12 characters at most. Empty means "keep the pup's own name". */
export const cleanName = (input: string) => Array.from(input.trim().replace(/\s+/g, ' ')).slice(0, 12).join('').trim()

export const FRIEND_LEVELS = [3, 8, 15, 25, 40]

/** A pup's friendship level and progress towards the next one. */
export function friendLevel(hearts: number) {
  const level = FRIEND_LEVELS.filter((t) => hearts >= t).length
  const from = level ? FRIEND_LEVELS[level - 1] : 0
  const to = FRIEND_LEVELS[level] ?? from // max level: the bar stays full
  return { level, from, to, max: level === FRIEND_LEVELS.length }
}

/**
 * Which pups visit on a given day, in arrival order. It's a shuffle seeded by
 * the user and the day, so every device shows the same pups without storing them.
 * Earned milestone pups join the pool; `firstUp` (earned but never met) come first.
 */
export function dogsForDay(userId: string, day: string, unlocked: string[] = [], firstUp: string[] = []): Dog[] {
  let seed = 2166136261
  for (const ch of `${userId}:${day}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const dogs = [...DOGS, ...MILESTONE_DOGS.filter((d) => unlocked.includes(d.id))]
  for (let i = dogs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[dogs[i], dogs[j]] = [dogs[j], dogs[i]]
  }
  const early = (d: Dog) => (firstUp.includes(d.id) ? 0 : 1)
  return dogs.sort((a, b) => early(a) - early(b)) // stable, so the shuffle holds otherwise
}
