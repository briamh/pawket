// Calendar-day helpers. Days are 'YYYY-MM-DD' strings in the phone's local time.

export type Frequency = 'weekly' | 'monthly' | 'yearly'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day of a Date as 'YYYY-MM-DD'. */
export const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** 'YYYY-MM-DD' → Date at local noon (noon avoids daylight-saving edge cases). */
export function fromDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate()

/**
 * The k-th date of a schedule that began on `start` (k = 0 is `start`).
 * Monthly and yearly keep the start's day of month, clamped to shorter
 * months (Jan 31 → Feb 28 → Mar 31), so dates never drift.
 */
export function occurrence(freq: Frequency, start: string, k: number): string {
  const s = fromDay(start)
  if (freq === 'weekly') {
    const d = new Date(s)
    d.setDate(d.getDate() + 7 * k)
    return toDay(d)
  }
  const months = freq === 'monthly' ? k : 12 * k
  const total = s.getFullYear() * 12 + s.getMonth() + months
  const y = Math.floor(total / 12)
  const m = total % 12
  return toDay(new Date(y, m, Math.min(s.getDate(), daysInMonth(y, m)), 12))
}

/** Index k of `day` in the schedule (the largest k whose occurrence is on or before `day`). */
export function occurrenceIndex(freq: Frequency, start: string, day: string): number {
  const s = fromDay(start)
  const d = fromDay(day)
  let k: number
  if (freq === 'weekly') k = Math.floor(Math.round((d.getTime() - s.getTime()) / 86_400_000) / 7)
  else {
    const months = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth()
    k = freq === 'monthly' ? months : Math.floor(months / 12)
  }
  k = Math.max(0, k)
  // Clamping can put an occurrence after `day` (e.g. the 31st vs the 30th); step back if so.
  while (k > 0 && occurrence(freq, start, k) > day) k -= 1
  return k
}

/** The first date of the schedule strictly after `day`. */
export function nextOccurrence(freq: Frequency, start: string, day: string): string {
  if (day < start) return start
  let k = occurrenceIndex(freq, start, day)
  while (occurrence(freq, start, k) <= day) k += 1
  return occurrence(freq, start, k)
}

/** The first date of the schedule on or after `day`. */
export const firstOnOrAfter = (freq: Frequency, start: string, day: string) =>
  day <= start ? start : occurrence(freq, start, occurrenceIndex(freq, start, day)) === day ? day : nextOccurrence(freq, start, day)

export const FREQUENCY_LABEL: Record<Frequency, string> = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' }

// ---------------------------------------------------------------- reminders

export type Reminder = { on: boolean; minutes: number } // minutes after midnight

/** The next week's reminders, skipping today if it already counts. */
export function reminderTimes(reminder: Reminder, countedToday: boolean, now = new Date()) {
  if (!reminder.on) return []
  const times: Date[] = []
  for (let i = 0; i < 7; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 0, reminder.minutes)
    if (at > now && !(i === 0 && countedToday)) times.push(at)
  }
  return times
}
