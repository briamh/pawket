import { describe, expect, it } from '@jest/globals'
import fs from 'fs'
import path from 'path'

import { dayXp, levelFromXp, newPups, openOffers, progress, spotCount, spotPrice, xpForLevel } from '../levels'
import { ALL_DOGS } from '../pups'

describe('xpForLevel', () => {
  it('follows 25 × L × (L − 1)', () => {
    expect(xpForLevel(1)).toBe(0)
    expect(xpForLevel(2)).toBe(50)
    expect(xpForLevel(5)).toBe(500)
    expect(xpForLevel(10)).toBe(2250)
  })
})

describe('levelFromXp', () => {
  it('turns XP into a level', () => {
    expect(levelFromXp(0)).toBe(1)
    expect(levelFromXp(49)).toBe(1)
    expect(levelFromXp(50)).toBe(2)
    expect(levelFromXp(499)).toBe(4)
    expect(levelFromXp(500)).toBe(5)
    expect(levelFromXp(2250)).toBe(10)
  })
  it('round-trips with xpForLevel', () => {
    for (let level = 1; level <= 30; level++) expect(levelFromXp(xpForLevel(level))).toBe(level)
  })
})

describe('progress', () => {
  it('shows XP into the current level and what the level needs', () => {
    expect(progress(175)).toEqual({ level: 3, into: 25, need: 150 })
  })
})

describe('dayXp', () => {
  it('pays 10 a day plus streak bonuses at 3, 7 and 30', () => {
    expect(dayXp(1)).toBe(10)
    expect(dayXp(3)).toBe(35)
    expect(dayXp(7)).toBe(60)
    expect(dayXp(30)).toBe(110)
    expect(dayXp(8)).toBe(10)
  })
})

describe('spots', () => {
  it('starts at 3, adds one at levels 5 and 10, plus bought spots', () => {
    expect(spotCount(1, 0)).toBe(3)
    expect(spotCount(5, 0)).toBe(4)
    expect(spotCount(10, 0)).toBe(5)
    expect(spotCount(10, 3)).toBe(8)
    expect(spotCount(4, 2)).toBe(5)
  })
  it('prices the next bought spot, none after 3', () => {
    expect(spotPrice(0)).toBe(300)
    expect(spotPrice(1)).toBe(600)
    expect(spotPrice(2)).toBe(1000)
    expect(spotPrice(3)).toBeNull()
  })
})

describe('openOffers', () => {
  it('lists unpicked offers by level, leaving out pups you already have', () => {
    const offers = [
      { level: 3, options: ['corgi', 'husky'], picked: null },
      { level: 2, options: ['beagle'], picked: null },
      { level: 4, options: ['golden'], picked: 'golden' },
    ]
    expect(openOffers(offers, ['corgi'])).toEqual([
      { level: 2, choices: ['beagle'] },
      { level: 3, choices: ['husky'] },
    ])
  })

  it('keeps an offer whose pups are all yours, with no choices left', () => {
    expect(openOffers([{ level: 2, options: ['corgi'], picked: null }], ['corgi'])).toEqual([{ level: 2, choices: [] }])
  })
})

describe('breed rarities', () => {
  it('match the server offer weights', () => {
    const sql = fs.readFileSync(path.join(__dirname, '../../../../supabase/migrations/20261008120000_resident_yard.sql'), 'utf8')
    const server = Object.fromEntries([...sql.matchAll(/\('(\w+)',\s*'(Common|Uncommon|Rare|Legendary)'\)/g)].map((m) => [m[1], m[2]]))
    expect(server).toEqual(Object.fromEntries(ALL_DOGS.map((d) => [d.id, d.rarity])))
  })
})

describe('newPups', () => {
  it('celebrates only milestone pups you did not already have (a level-up pick may have found them first)', () => {
    expect(newPups(['golden', 'beagle'], ['samoyed', 'golden'])).toEqual(['beagle'])
    expect(newPups(['golden'], ['golden'])).toEqual([])
  })
})
