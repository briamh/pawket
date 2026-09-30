import { describe, expect, it } from '@jest/globals'

import { firstOnOrAfter, nextOccurrence, occurrence, occurrenceIndex, reminderTimes } from '../dates'

describe('occurrence', () => {
  it('keeps the start day of month and clamps short months', () => {
    expect(occurrence('monthly', '2026-01-31', 0)).toBe('2026-01-31')
    expect(occurrence('monthly', '2026-01-31', 1)).toBe('2026-02-28')
    expect(occurrence('monthly', '2026-01-31', 2)).toBe('2026-03-31')
    expect(occurrence('monthly', '2027-12-15', 1)).toBe('2028-01-15')
  })
  it('handles leap days yearly', () => {
    expect(occurrence('yearly', '2028-02-29', 1)).toBe('2029-02-28')
    expect(occurrence('yearly', '2028-02-29', 4)).toBe('2032-02-29')
  })
  it('steps weekly across month ends', () => {
    expect(occurrence('weekly', '2026-09-28', 1)).toBe('2026-10-05')
  })
})

describe('nextOccurrence', () => {
  it('finds the next date strictly after a day', () => {
    expect(nextOccurrence('monthly', '2026-01-31', '2026-01-31')).toBe('2026-02-28')
    expect(nextOccurrence('monthly', '2026-01-31', '2026-02-28')).toBe('2026-03-31')
    expect(nextOccurrence('weekly', '2026-09-01', '2026-09-10')).toBe('2026-09-15')
    expect(nextOccurrence('monthly', '2026-10-05', '2026-09-28')).toBe('2026-10-05')
  })
})

describe('occurrenceIndex / firstOnOrAfter', () => {
  it('maps days back onto the schedule', () => {
    expect(occurrenceIndex('monthly', '2026-01-31', '2026-04-30')).toBe(3)
    expect(occurrenceIndex('monthly', '2026-01-31', '2026-04-29')).toBe(2)
    expect(firstOnOrAfter('monthly', '2026-01-15', '2026-09-15')).toBe('2026-09-15')
    expect(firstOnOrAfter('monthly', '2026-01-15', '2026-09-16')).toBe('2026-10-15')
  })
})

describe('reminderTimes', () => {
  const at8pm = { on: true, minutes: 20 * 60 }
  const morning = new Date(2026, 8, 29, 9, 0)
  it('schedules the next 7 evenings, today included while it has not counted', () => {
    const times = reminderTimes(at8pm, false, morning)
    expect(times).toHaveLength(7)
    expect(times[0]).toEqual(new Date(2026, 8, 29, 20, 0))
    expect(times[6]).toEqual(new Date(2026, 9, 5, 20, 0))
  })
  it('skips today once it counts, or once 8pm has passed', () => {
    expect(reminderTimes(at8pm, true, morning)[0]).toEqual(new Date(2026, 8, 30, 20, 0))
    expect(reminderTimes(at8pm, false, new Date(2026, 8, 29, 21, 0))).toHaveLength(6)
  })
  it('schedules nothing when turned off', () => {
    expect(reminderTimes({ ...at8pm, on: false }, false, morning)).toEqual([])
  })
})
