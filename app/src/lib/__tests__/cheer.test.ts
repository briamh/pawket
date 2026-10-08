import { describe, expect, it } from '@jest/globals'

import { cheerCount } from '../cheer'

describe('cheerCount', () => {
  it('never cheers on the first reading after opening', () => {
    expect(cheerCount(null, 2)).toBe(false)
  })
  it('cheers only when a new category was logged', () => {
    expect(cheerCount(1, 1)).toBe(false)
    expect(cheerCount(1, 2)).toBe(true)
    expect(cheerCount(2, 1)).toBe(false)
  })
})
