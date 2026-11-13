import { describe, expect, it } from '@jest/globals'

import { cleanName, DOGS, dogsForDay, friendLevel } from '../pups'

describe('dogsForDay', () => {
  it('is the same on every call, so every device agrees', () => {
    expect(dogsForDay('user-a', '2026-09-29').map((d) => d.id)).toEqual(dogsForDay('user-a', '2026-09-29').map((d) => d.id))
  })

  it('uses every pup once', () => {
    expect(new Set(dogsForDay('user-a', '2026-09-29').map((d) => d.id)).size).toBe(DOGS.length)
  })

  it('adds earned milestone pups, and brings unmet ones first', () => {
    const dogs = dogsForDay('user-a', '2026-09-29', ['golden', 'poodle'], ['poodle'])
    expect(dogs).toHaveLength(DOGS.length + 2)
    expect(dogs[0].id).toBe('poodle')
    expect(dogs.some((d) => d.id === 'bernese')).toBe(false)
  })

  it('changes from day to day', () => {
    const week = ['23', '24', '25', '26', '27', '28', '29'].map((d) => dogsForDay('user-a', `2026-09-${d}`)[0].id)
    expect(new Set(week).size).toBeGreaterThan(1)
  })
})

describe('friendLevel', () => {
  it('counts levels at 3, 8, 15, 25 and 40 hearts', () => {
    expect([0, 2, 3, 7, 8, 39, 40, 99].map((h) => friendLevel(h).level)).toEqual([0, 0, 1, 1, 2, 4, 5, 5])
  })

  it('reports progress within the level', () => {
    expect(friendLevel(10)).toEqual({ level: 2, from: 8, to: 15, max: false })
    expect(friendLevel(40)).toEqual({ level: 5, from: 40, to: 40, max: true })
  })
})

describe('cleanName', () => {
  it('trims and collapses spaces', () => {
    expect(cleanName('  Sir   Fluff  ')).toBe('Sir Fluff')
  })

  it('is empty for nothing but spaces, so the pup keeps its own name', () => {
    expect(cleanName('')).toBe('')
    expect(cleanName('   ')).toBe('')
  })

  it('keeps at most 12 characters, without splitting an emoji', () => {
    expect(cleanName('Abcdefghijklmnop')).toBe('Abcdefghijkl')
    expect(cleanName('🐶 Bo')).toBe('🐶 Bo')
    expect(cleanName('Abcdefghijk🐶🐶')).toBe('Abcdefghijk🐶')
  })
})
