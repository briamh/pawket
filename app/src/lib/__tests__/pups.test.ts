import { describe, expect, it } from '@jest/globals'

import { DOGS, dogsForDay } from '../pups'

describe('dogsForDay', () => {
  it('is the same on every call, so every device agrees', () => {
    expect(dogsForDay('user-a', '2026-09-29').map((d) => d.id)).toEqual(dogsForDay('user-a', '2026-09-29').map((d) => d.id))
  })

  it('uses every pup once', () => {
    expect(new Set(dogsForDay('user-a', '2026-09-29').map((d) => d.id)).size).toBe(DOGS.length)
  })

  it('changes from day to day', () => {
    const week = ['23', '24', '25', '26', '27', '28', '29'].map((d) => dogsForDay('user-a', `2026-09-${d}`)[0].id)
    expect(new Set(week).size).toBeGreaterThan(1)
  })
})
