import type { DogId } from './art'

// The pups, and the things you can buy for them and their yard.
// Prices must match public.shop_items (supabase/migrations/20260929120000_yard.sql),
// which is what the server actually charges.

export type Dog = {
  id: DogId
  name: string
  breed: string
  rarity: 'Common' | 'Uncommon' | 'Rare'
  /** yard width in points */
  width: number
  lines: string[]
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

export const dogById = (id: string) => DOGS.find((d) => d.id === id) ?? DOGS[0]

/** Undiscovered pups, shown as silhouettes in the Dog-ex. */
export const LOCKED_DOGS = ['Golden', 'Frenchie', 'Beagle', 'Poodle', 'Bernese']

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
 */
export function dogsForDay(userId: string, day: string): Dog[] {
  let seed = 2166136261
  for (const ch of `${userId}:${day}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const dogs = [...DOGS]
  for (let i = dogs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[dogs[i], dogs[j]] = [dogs[j], dogs[i]]
  }
  return dogs
}
