import { randomUUID } from 'expo-crypto'
import type { SQLiteDatabase } from 'expo-sqlite'

import { toDay } from '@/lib/dates'

import type {
  AccountWithBalance,
  Budget,
  EntryType,
  PlanKind,
  SavingsDeposit,
  SavingsPlan,
  SavingsPlanRow,
} from './types'
import { changed, now, queue, softDelete } from './write'

const monthRange = (year: number, month: number) => [new Date(year, month, 1).toISOString(), new Date(year, month + 1, 1).toISOString()]

// ---------------------------------------------------------------- budgets

export type BudgetRow = Budget & {
  spent_cents: number
  category_name: string | null
  category_icon: string | null
  category_tint: string | null
}

/** This month's budgets with what's been spent against each (overall first). */
export async function listBudgetsForMonth(db: SQLiteDatabase, year: number, month: number) {
  const [from, to] = monthRange(year, month)
  return db.getAllAsync<BudgetRow>(
    `select b.*, c.name as category_name, c.icon as category_icon, c.tint as category_tint,
       coalesce((select sum(e.amount_cents) from entries e
         where e.deleted_at is null and e.type = 'expense' and e.occurred_at >= ? and e.occurred_at < ?
           and (b.category_id is null or e.category_id = b.category_id)), 0) as spent_cents
     from budgets b left join categories c on c.id = b.category_id
     where b.deleted_at is null
     order by b.category_id is not null, c.sort_order`,
    from,
    to,
  )
}

/** Set the overall (categoryId null) or a category's monthly budget; one per category. */
export async function setBudget(db: SQLiteDatabase, userId: string, categoryId: string | null, amountCents: number) {
  const existing = await db.getFirstAsync<Budget>(
    `select * from budgets where deleted_at is null and ${categoryId ? 'category_id = ?' : 'category_id is null'} limit 1`,
    ...(categoryId ? [categoryId] : []),
  )
  const t = now()
  const id = existing?.id ?? randomUUID()
  await db.withTransactionAsync(async () => {
    if (existing) await db.runAsync('update budgets set amount_cents = ?, updated_at = ? where id = ?', amountCents, t, id)
    else
      await db.runAsync(
        'insert into budgets (id, user_id, category_id, amount_cents, created_at, updated_at) values (?, ?, ?, ?, ?, ?)',
        id, userId, categoryId, amountCents, t, t,
      )
    await queue(db, 'budgets', id)
  })
  changed('budgets')
}

export const deleteBudget = (db: SQLiteDatabase, id: string) => softDelete(db, 'budgets', id)

/** How close to a limit: 'ok', 'near' (80%+) or 'over'. */
export const budgetState = (spent: number, limit: number) => (spent > limit ? 'over' : spent >= limit * 0.8 ? 'near' : 'ok')

// ---------------------------------------------------------------- accounts & transfers

export const listAccountsWithBalances = (db: SQLiteDatabase) =>
  db.getAllAsync<AccountWithBalance>(
    `select a.*, a.starting_balance_cents
       + coalesce((select sum(case when e.type = 'income' then e.amount_cents else -e.amount_cents end)
                   from entries e where e.account_id = a.id and e.deleted_at is null), 0)
       + coalesce((select sum(t.amount_cents) from transfers t where t.to_account_id = a.id and t.deleted_at is null), 0)
       - coalesce((select sum(t.amount_cents) from transfers t where t.from_account_id = a.id and t.deleted_at is null), 0)
       as balance_cents
     from accounts a where a.deleted_at is null
     order by a.archived, a.sort_order, a.name`,
  )

export const ACCOUNT_KINDS = [
  { kind: 'cash', label: 'Cash', icon: 'salary' },
  { kind: 'debit', label: 'Debit / checking', icon: 'phone' },
  { kind: 'credit', label: 'Credit card', icon: 'shopping' },
  { kind: 'ewallet', label: 'E-wallet', icon: 'freelance' },
  { kind: 'savings', label: 'Savings account', icon: 'savings' },
] as const

export type AccountInput = { name: string; kind: string; icon: string; startingBalanceCents: number; archived: boolean }

export async function saveAccount(db: SQLiteDatabase, userId: string, id: string | null, input: AccountInput) {
  const t = now()
  const rowId = id ?? randomUUID()
  await db.withTransactionAsync(async () => {
    if (id) {
      await db.runAsync(
        'update accounts set name = ?, kind = ?, icon = ?, starting_balance_cents = ?, archived = ?, updated_at = ? where id = ?',
        input.name.trim(), input.kind, input.icon, input.startingBalanceCents, input.archived ? 1 : 0, t, id,
      )
    } else {
      const last = await db.getFirstAsync<{ n: number | null }>('select max(sort_order) as n from accounts')
      await db.runAsync(
        `insert into accounts (id, user_id, name, kind, icon, starting_balance_cents, sort_order, archived, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        rowId, userId, input.name.trim(), input.kind, input.icon, input.startingBalanceCents, (last?.n ?? -1) + 1, t, t,
      )
    }
    await queue(db, 'accounts', rowId)
  })
  changed('accounts')
  return rowId
}

export async function createTransfer(
  db: SQLiteDatabase,
  userId: string,
  input: { fromAccountId: string; toAccountId: string; amountCents: number; note: string; occurredAt: string },
) {
  if (input.fromAccountId === input.toAccountId) throw new Error('Pick two different accounts')
  const id = randomUUID()
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `insert into transfers (id, user_id, from_account_id, to_account_id, amount_cents, note, occurred_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, userId, input.fromAccountId, input.toAccountId, input.amountCents, input.note.trim(), input.occurredAt, t, t,
    )
    await queue(db, 'transfers', id)
  })
  changed('transfers', 'accounts')
}

export const deleteTransfer = async (db: SQLiteDatabase, id: string) => {
  await softDelete(db, 'transfers', id)
  changed('accounts')
}

/** Recent money in and out of one account: entries and transfers, newest first. */
export type ActivityRow = {
  id: string
  kind: 'entry' | 'transfer'
  label: string
  note: string
  icon: string
  tint: string
  cents: number // + in, − out
  occurred_at: string
}

export async function accountActivity(db: SQLiteDatabase, accountId: string, limit = 50): Promise<ActivityRow[]> {
  const entries = await db.getAllAsync<ActivityRow>(
    `select e.id, 'entry' as kind, c.name as label, e.note, c.icon, c.tint,
       case when e.type = 'income' then e.amount_cents else -e.amount_cents end as cents, e.occurred_at
     from entries e join categories c on c.id = e.category_id
     where e.account_id = ? and e.deleted_at is null
     order by e.occurred_at desc limit ?`,
    accountId,
    limit,
  )
  const transfers = await db.getAllAsync<ActivityRow>(
    `select t.id, 'transfer' as kind,
       case when t.to_account_id = ? then 'From ' || fa.name else 'To ' || ta.name end as label,
       t.note, 'refund' as icon, 'blue' as tint,
       case when t.to_account_id = ? then t.amount_cents else -t.amount_cents end as cents, t.occurred_at
     from transfers t join accounts fa on fa.id = t.from_account_id join accounts ta on ta.id = t.to_account_id
     where (t.from_account_id = ? or t.to_account_id = ?) and t.deleted_at is null
     order by t.occurred_at desc limit ?`,
    accountId, accountId, accountId, accountId, limit,
  )
  return [...entries, ...transfers].sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1)).slice(0, limit)
}

// ---------------------------------------------------------------- savings

/** How each plan kind turns into slots (weeks/days/months) and amounts. */
export const PLAN_KINDS: Record<PlanKind, { title: string; blurb: string; icon: string; tint: string }> = {
  free: { title: 'Free Plan', blurb: 'Your goal, your pace', icon: 'savings', tint: 'peach' },
  weekly52: { title: '52-Week', blurb: 'Week n, save n × your step', icon: 'calendar', tint: 'blue' },
  daily365: { title: '365-Day', blurb: 'A little every day', icon: 'bonus', tint: 'pink' },
  monthly: { title: 'Monthly', blurb: 'Same amount each month', icon: 'investment', tint: 'mint' },
}

/** Number of tick-off slots for challenge plans (0 = free plan, no slots). */
export function planSlots(plan: Pick<SavingsPlan, 'kind' | 'goal_cents' | 'step_cents'>) {
  if (plan.kind === 'weekly52') return 52
  if (plan.kind === 'daily365') return 365
  if (plan.kind === 'monthly') return Math.max(1, Math.ceil(plan.goal_cents / plan.step_cents))
  return 0
}

/** Amount for slot n (1-based). */
export const slotAmount = (plan: Pick<SavingsPlan, 'kind' | 'step_cents'>, n: number) =>
  plan.kind === 'weekly52' ? n * plan.step_cents : plan.step_cents

/** Goal implied by a challenge's step (52-week: 1+2+…+52 = 1,378 steps). */
export function challengeGoal(kind: PlanKind, stepCents: number, months = 12) {
  if (kind === 'weekly52') return 1378 * stepCents
  if (kind === 'daily365') return 365 * stepCents
  if (kind === 'monthly') return months * stepCents
  return 0
}

export const listPlans = (db: SQLiteDatabase) =>
  db.getAllAsync<SavingsPlanRow>(
    `select p.*, coalesce(sum(d.amount_cents), 0) as saved_cents, count(d.id) as deposits
     from savings_plans p left join savings_deposits d on d.plan_id = p.id and d.deleted_at is null
     where p.deleted_at is null
     group by p.id
     order by p.archived, p.created_at`,
  )

export const getPlan = (db: SQLiteDatabase, id: string) => db.getFirstAsync<SavingsPlan>('select * from savings_plans where id = ?', id)

export const listDeposits = (db: SQLiteDatabase, planId: string) =>
  db.getAllAsync<SavingsDeposit>(
    'select * from savings_deposits where plan_id = ? and deleted_at is null order by occurred_at desc',
    planId,
  )

export type PlanInput = { name: string; kind: PlanKind; goalCents: number; stepCents: number; dog: string }

export async function savePlan(db: SQLiteDatabase, userId: string, id: string | null, input: PlanInput) {
  const t = now()
  const rowId = id ?? randomUUID()
  await db.withTransactionAsync(async () => {
    if (id) {
      await db.runAsync(
        'update savings_plans set name = ?, goal_cents = ?, step_cents = ?, dog = ?, updated_at = ? where id = ?',
        input.name.trim(), input.goalCents, input.stepCents, input.dog, t, id,
      )
    } else {
      await db.runAsync(
        `insert into savings_plans (id, user_id, name, kind, goal_cents, step_cents, start_date, dog, archived, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        rowId, userId, input.name.trim(), input.kind, input.goalCents, input.stepCents, toDay(new Date()), input.dog, t, t,
      )
    }
    await queue(db, 'savings_plans', rowId)
  })
  changed('savings_plans')
  return rowId
}

export const deletePlan = (db: SQLiteDatabase, id: string) => softDelete(db, 'savings_plans', id)

export async function addDeposit(
  db: SQLiteDatabase,
  userId: string,
  input: { planId: string; amountCents: number; slot?: number | null; note?: string },
) {
  const id = randomUUID()
  const t = now()
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `insert into savings_deposits (id, user_id, plan_id, amount_cents, slot, note, occurred_at, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, userId, input.planId, input.amountCents, input.slot ?? null, (input.note ?? '').trim(), t, t, t,
    )
    await queue(db, 'savings_deposits', id)
  })
  changed('savings_deposits', 'savings_plans')
}

export const deleteDeposit = async (db: SQLiteDatabase, id: string) => {
  await softDelete(db, 'savings_deposits', id)
  changed('savings_plans')
}

// ---------------------------------------------------------------- stats & bills

export type CategoryTotal = { category_id: string; name: string; icon: string; tint: string; cents: number }

export async function categoryTotals(db: SQLiteDatabase, year: number, month: number, type: EntryType) {
  const [from, to] = monthRange(year, month)
  return db.getAllAsync<CategoryTotal>(
    `select c.id as category_id, c.name, c.icon, c.tint, sum(e.amount_cents) as cents
     from entries e join categories c on c.id = e.category_id
     where e.deleted_at is null and e.type = ? and e.occurred_at >= ? and e.occurred_at < ?
     group by c.id order by cents desc`,
    type,
    from,
    to,
  )
}

/** Light rows for a time range, grouped by the caller in local time. */
export const entriesBetween = (db: SQLiteDatabase, fromIso: string, toIso: string) =>
  db.getAllAsync<{ type: EntryType; amount_cents: number; occurred_at: string }>(
    `select type, amount_cents, occurred_at from entries
     where deleted_at is null and occurred_at >= ? and occurred_at < ?`,
    fromIso,
    toIso,
  )
