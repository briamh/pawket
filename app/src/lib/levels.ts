// Pawket levels: XP from days that count unlocks yard spots and new friends.
// These numbers must match the server (_add_xp / _count_day in
// supabase/migrations/20261008120000_resident_yard.sql).

export const STARTERS = ['samoyed', 'pug', 'shiba'] as const
export const SPOT_LEVELS = [5, 10] // each adds a free yard spot
const SPOT_PRICES = [300, 600, 1000] // Biscuits for the 1st, 2nd and 3rd bought spot
const STREAK_XP: Partial<Record<number, number>> = { 3: 25, 7: 50, 30: 100 }

/** Total XP needed to reach a level: going from L to L+1 takes 50 × L. */
export const xpForLevel = (level: number) => 25 * level * (level - 1)

export function levelFromXp(xp: number) {
  let level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 25)) / 2)
  while (xpForLevel(level + 1) <= xp) level++ // guard against float rounding
  while (level > 1 && xpForLevel(level) > xp) level--
  return level
}

/** Where you are inside your current level. */
export function progress(xp: number) {
  const level = levelFromXp(xp)
  return { level, into: xp - xpForLevel(level), need: xpForLevel(level + 1) - xpForLevel(level) }
}

/** XP for a day that counts, with the streak bonus on milestone days. */
export const dayXp = (streak: number) => 10 + (STREAK_XP[streak] ?? 0)

export const spotCount = (level: number, bought: number) => 3 + SPOT_LEVELS.filter((l) => level >= l).length + bought

/** Price of the next bought spot, or null once all 3 are bought. */
export const spotPrice = (bought: number) => SPOT_PRICES[bought] ?? null

/** A saved level-up offer. `picked` is the chosen dog, 'biscuits', or null while waiting. */
export type Offer = { level: number; options: string[]; picked: string | null }

/** Offers still waiting, lowest level first, with only the pups you don't have yet. */
export const openOffers = (offers: Offer[], pups: string[]) =>
  offers
    .filter((o) => !o.picked)
    .sort((a, b) => a.level - b.level)
    .map((o) => ({ level: o.level, choices: o.options.filter((d) => !pups.includes(d)) }))

/** Milestone pups worth a "new pup" pop-up: not ones you already found at a level-up. */
export const newPups = (earned: string[], pups: string[]) => earned.filter((d) => !pups.includes(d))
