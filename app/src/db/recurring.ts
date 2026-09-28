import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto'
import type { SQLiteDatabase } from 'expo-sqlite'

import { firstOnOrAfter, fromDay, nextOccurrence, toDay } from '@/lib/dates'

import { getDefaultBook } from './ledger'
import type { Frequency, Recurring, RecurringRow, EntryType } from './types'
import { changed, now, queue, softDelete } from './write'

// Repeating entries (rent, subscriptions, paychecks). Each phone creates the
// entries a rule is due for. A generated entry's id is derived from the rule
// and the date, so two phones generating the same rent payment produce the
// same row instead of a duplicate.

const MAX_CATCH_UP = 400 // don't flood the ledger if a rule was set up far in the past

/** A stable UUID for "rule X on day Y" (name-based, SHA-1, like UUID v5). */
async function generatedEntryId(ruleId: string, day: string) {
  const hex = await digestStringAsync(CryptoDigestAlgorithm.SHA1, `pawket:recurring:${ruleId}:${day}`)
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

export const listRecurring = (db: SQLiteDatabase) =>
  db.getAllAsync<RecurringRow>(
    `select r.*, c.name as category_name, c.icon as category_icon, c.tint as category_tint
     from recurring r join categories c on c.id = r.category_id
     where r.deleted_at is null
     order by r.paused, r.next_date`,
  )

export const getRecurring = (db: SQLiteDatabase, id: string) =>
  db.getFirstAsync<Recurring>('select * from recurring where id = ?', id)

export type RecurringInput = {
  type: EntryType
  categoryId: string
  accountId: string | null
  amountCents: number
  note: string
  frequency: Frequency
  startDate: string
  endDate: string | null
}

export async function createRecurring(db: SQLiteDatabase, userId: string, input: RecurringInput) {
  const book = await getDefaultBook(db)
  if (!book) throw new Error('Your ledger is still loading. Try again in a moment.')
  const id = randomUUID()
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `insert into recurring (id, user_id, book_id, category_id, account_id, type, amount_cents, note, frequency,
        start_date, next_date, end_date, paused, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      id, userId, book.id, input.categoryId, input.accountId, input.type, input.amountCents, input.note.trim(),
      input.frequency, input.startDate, input.startDate, input.endDate, t, t,
    )
    await queue(db, 'recurring', id)
  })
  await generateDueEntries(db)
  changed('recurring', 'entries')
  return id
}

export async function updateRecurring(db: SQLiteDatabase, id: string, input: RecurringInput) {
  const current = await getRecurring(db, id)
  if (!current) return
  // Changing the schedule restarts it from today (past entries stay as they are).
  const scheduleChanged = current.frequency !== input.frequency || current.start_date !== input.startDate
  const today = toDay(new Date())
  const next = scheduleChanged
    ? input.startDate >= today
      ? input.startDate
      : firstOnOrAfter(input.frequency, input.startDate, today)
    : current.next_date
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `update recurring set type = ?, category_id = ?, account_id = ?, amount_cents = ?, note = ?, frequency = ?,
        start_date = ?, next_date = ?, end_date = ?, updated_at = ? where id = ?`,
      input.type, input.categoryId, input.accountId, input.amountCents, input.note.trim(), input.frequency,
      input.startDate, next, input.endDate, now(), id,
    )
    await queue(db, 'recurring', id)
  })
  await generateDueEntries(db)
  changed('recurring', 'entries')
}

export async function setRecurringPaused(db: SQLiteDatabase, id: string, paused: boolean) {
  const current = await getRecurring(db, id)
  if (!current) return
  // Resuming skips the dates missed while paused.
  const today = toDay(new Date())
  const next = !paused && current.next_date < today ? firstOnOrAfter(current.frequency, current.start_date, today) : current.next_date
  await db.withTransactionAsync(async () => {
    await db.runAsync('update recurring set paused = ?, next_date = ?, updated_at = ? where id = ?', paused ? 1 : 0, next, now(), id)
    await queue(db, 'recurring', id)
  })
  changed('recurring')
}

export const deleteRecurring = (db: SQLiteDatabase, id: string) => softDelete(db, 'recurring', id)

/**
 * Create the entries every active rule is due for, up to today, and move each
 * rule's next_date on. Returns how many entries were created. Entries the
 * person already deleted are not brought back (their ids still exist locally).
 */
export async function generateDueEntries(db: SQLiteDatabase): Promise<number> {
  const today = toDay(new Date())
  const rules = await db.getAllAsync<Recurring>(
    'select * from recurring where deleted_at is null and paused = 0 and next_date <= ?',
    today,
  )
  let created = 0
  for (const r of rules) {
    let day = r.next_date
    let guard = 0
    await db.withTransactionAsync(async () => {
      while (day <= today && (!r.end_date || day <= r.end_date) && guard < MAX_CATCH_UP) {
        const id = await generatedEntryId(r.id, day)
        const t = now()
        const res = await db.runAsync(
          `insert or ignore into entries (id, user_id, book_id, category_id, account_id, type, amount_cents, note,
            occurred_at, recurring_id, created_at, updated_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id, r.user_id, r.book_id, r.category_id, r.account_id, r.type, r.amount_cents, r.note,
          fromDay(day).toISOString(), r.id, t, t,
        )
        if (res.changes) {
          await queue(db, 'entries', id)
          created += 1
        }
        day = nextOccurrence(r.frequency, r.start_date, day)
        guard += 1
      }
      if (day !== r.next_date) {
        await db.runAsync('update recurring set next_date = ?, updated_at = ? where id = ?', day, now(), r.id)
        await queue(db, 'recurring', r.id)
      }
    })
  }
  if (created || rules.length) changed('entries', 'recurring')
  return created
}

export type Upcoming = { rule: RecurringRow; day: string }

/** Active rules' dates from tomorrow through the next `days` days, soonest first. */
export async function listUpcoming(db: SQLiteDatabase, days = 30): Promise<Upcoming[]> {
  const today = toDay(new Date())
  const until = new Date()
  until.setDate(until.getDate() + days)
  const last = toDay(until)
  const rules = (await listRecurring(db)).filter((r) => !r.paused)
  const out: Upcoming[] = []
  for (const rule of rules) {
    let day = rule.next_date <= today ? nextOccurrence(rule.frequency, rule.start_date, today) : rule.next_date
    while (day <= last && (!rule.end_date || day <= rule.end_date)) {
      out.push({ rule, day })
      day = nextOccurrence(rule.frequency, rule.start_date, day)
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
}
