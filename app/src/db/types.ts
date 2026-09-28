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
