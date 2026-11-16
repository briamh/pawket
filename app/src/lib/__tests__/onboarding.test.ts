import { describe, expect, it } from '@jest/globals'
import type { SQLiteDatabase } from 'expo-sqlite'

import { favouriteFirst, finishOnboarding, needsOnboarding } from '../onboarding'

/** A stand-in for the phone's database: answers the two lookups and records writes. */
function fakeDb({ onboarded = false, entries = false }) {
  const writes: string[] = []
  const db = {
    getFirstAsync: async (sql: string) => ((/from meta/.test(sql) ? onboarded : entries) ? { 1: 1 } : null),
    runAsync: async (sql: string) => void writes.push(sql),
  }
  return { db: db as unknown as SQLiteDatabase, writes }
}

describe('needsOnboarding', () => {
  it('is shown on a brand-new phone, and nothing is saved until it ends', async () => {
    const { db, writes } = fakeDb({})
    expect(await needsOnboarding(db)).toBe(true)
    expect(writes).toEqual([])
  })

  it('is skipped for a player who already has entries, and remembers that', async () => {
    const { db, writes } = fakeDb({ entries: true })
    expect(await needsOnboarding(db)).toBe(false)
    expect(writes).toHaveLength(1)
  })

  it('is skipped once finished', async () => {
    const { db, writes } = fakeDb({ onboarded: true, entries: false })
    expect(await needsOnboarding(db)).toBe(false)
    expect(writes).toEqual([])
  })
})

describe('finishOnboarding', () => {
  it('saves that the welcome is done', async () => {
    const { db, writes } = fakeDb({})
    await finishOnboarding(db)
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatch(/onboarded/)
  })
})

describe('favouriteFirst', () => {
  const starters = ['samoyed', 'pug', 'shiba']

  it('moves the favourite to the front of the pups that are out', () => {
    expect(favouriteFirst(starters, 'pug', starters)).toEqual(['pug', 'samoyed', 'shiba'])
  })

  it('keeps every pup a returning player already has out', () => {
    expect(favouriteFirst(['corgi', 'pug', 'husky', 'samoyed'], 'pug', starters)).toEqual(['pug', 'corgi', 'husky', 'samoyed'])
  })

  it('changes nothing when the favourite already leads (also after going back and re-picking)', () => {
    expect(favouriteFirst(starters, 'samoyed', starters)).toBeNull()
    expect(favouriteFirst(['pug', 'samoyed', 'shiba'], 'samoyed', starters)).toEqual(['samoyed', 'pug', 'shiba'])
  })

  it('uses the starters while the yard has not loaded', () => {
    expect(favouriteFirst([], 'shiba', starters)).toEqual(['shiba', 'samoyed', 'pug'])
  })
})
