// Rows as stored on the phone (see schema.ts).

export type EntryType = 'expense' | 'income'

export type Book = {
  id: string
  user_id: string
  name: string
  icon: string
  is_default: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type Account = {
  id: string
  user_id: string
  name: string
  kind: string
  icon: string
  starting_balance_cents: number
  sort_order: number
  archived: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type Category = {
  id: string
  user_id: string
  type: EntryType
  key: string | null
  name: string
  icon: string
  tint: string
  sort_order: number
  hidden: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type Entry = {
  id: string
  user_id: string
  book_id: string
  category_id: string
  account_id: string | null
  type: EntryType
  amount_cents: number
  note: string
  occurred_at: string
  receipt_path: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

/** An entry with its category's look, for lists. */
export type EntryRow = Entry & { category_name: string; category_icon: string; category_tint: string }

export type Frequency = 'weekly' | 'monthly' | 'yearly'

export type Recurring = {
  id: string
  user_id: string
  book_id: string
  category_id: string
  account_id: string | null
  type: EntryType
  amount_cents: number
  note: string
  frequency: Frequency
  start_date: string
  next_date: string
  end_date: string | null
  paused: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}
export type RecurringRow = Recurring & { category_name: string; category_icon: string; category_tint: string }

export type Budget = {
  id: string
  user_id: string
  category_id: string | null
  amount_cents: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type Transfer = {
  id: string
  user_id: string
  from_account_id: string
  to_account_id: string
  amount_cents: number
  note: string
  occurred_at: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type AccountWithBalance = Account & { balance_cents: number }

export type PlanKind = 'free' | 'weekly52' | 'daily365' | 'monthly'

export type SavingsPlan = {
  id: string
  user_id: string
  name: string
  kind: PlanKind
  goal_cents: number
  step_cents: number
  start_date: string
  dog: string
  archived: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}
export type SavingsPlanRow = SavingsPlan & { saved_cents: number; deposits: number }

export type SavingsDeposit = {
  id: string
  user_id: string
  plan_id: string
  amount_cents: number
  slot: number | null
  note: string
  occurred_at: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}
