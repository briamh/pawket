import type { SQLiteDatabase } from 'expo-sqlite'

// The phone keeps its own copy of the ledger so logging works offline.
// Tables mirror supabase/migrations (booleans as 0/1, timestamps as ISO text).
// Each migration runs once; PRAGMA user_version records how far we got.
const MIGRATIONS: string[] = [
  `
  create table meta (key text primary key not null, value text);

  create table books (
    id text primary key not null,
    user_id text not null,
    name text not null,
    icon text not null default 'notebook',
    is_default integer not null default 0,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table accounts (
    id text primary key not null,
    user_id text not null,
    name text not null,
    kind text not null,
    icon text not null,
    starting_balance_cents integer not null default 0,
    sort_order integer not null default 0,
    archived integer not null default 0,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table categories (
    id text primary key not null,
    user_id text not null,
    type text not null,
    key text,
    name text not null,
    icon text not null,
    tint text not null,
    sort_order integer not null default 0,
    hidden integer not null default 0,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table entries (
    id text primary key not null,
    user_id text not null,
    book_id text not null,
    category_id text not null,
    account_id text,
    type text not null,
    amount_cents integer not null,
    note text not null default '',
    occurred_at text not null,
    receipt_path text,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );
  create index entries_occurred on entries (occurred_at);

  -- Local changes not yet uploaded, one row per changed record.
  create table outbox (
    tbl text not null,
    row_id text not null,
    queued_at text not null,
    primary key (tbl, row_id)
  );
  `,
  // v2: money features (mirrors supabase/migrations/20260928160000_money_features.sql)
  `
  alter table entries add column recurring_id text;

  create table recurring (
    id text primary key not null,
    user_id text not null,
    book_id text not null,
    category_id text not null,
    account_id text,
    type text not null,
    amount_cents integer not null,
    note text not null default '',
    frequency text not null,
    start_date text not null,
    next_date text not null,
    end_date text,
    paused integer not null default 0,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table budgets (
    id text primary key not null,
    user_id text not null,
    category_id text,
    amount_cents integer not null,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table transfers (
    id text primary key not null,
    user_id text not null,
    from_account_id text not null,
    to_account_id text not null,
    amount_cents integer not null,
    note text not null default '',
    occurred_at text not null,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table savings_plans (
    id text primary key not null,
    user_id text not null,
    name text not null,
    kind text not null,
    goal_cents integer not null,
    step_cents integer not null default 100,
    start_date text not null,
    dog text not null default 'corgi',
    archived integer not null default 0,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );

  create table savings_deposits (
    id text primary key not null,
    user_id text not null,
    plan_id text not null,
    amount_cents integer not null,
    slot integer,
    note text not null default '',
    occurred_at text not null,
    created_at text not null,
    updated_at text not null,
    deleted_at text
  );
  create index savings_deposits_plan on savings_deposits (plan_id);
  `,
]

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL')
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')
  let version = row?.user_version ?? 0
  while (version < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version])
    })
    version += 1
    await db.execAsync(`PRAGMA user_version = ${version}`)
  }
}

// Upload order matters: parents before the rows that point at them.
export const SYNCED_TABLES = [
  'books',
  'accounts',
  'categories',
  'recurring',
  'entries',
  'budgets',
  'transfers',
  'savings_plans',
  'savings_deposits',
] as const
export type SyncedTable = (typeof SYNCED_TABLES)[number]

// Which columns are 0/1 locally but true/false in Postgres.
export const BOOLEAN_COLUMNS: Record<SyncedTable, string[]> = {
  books: ['is_default'],
  accounts: ['archived'],
  categories: ['hidden'],
  recurring: ['paused'],
  entries: [],
  budgets: [],
  transfers: [],
  savings_plans: ['archived'],
  savings_deposits: [],
}
