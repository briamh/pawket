import { describe, expect, it } from '@jest/globals'

import { dayXp, levelFromXp, progress, spotCount, spotPrice, xpForLevel } from '../levels'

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
