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

export const SYNCED_TABLES = ['books', 'accounts', 'categories', 'entries'] as const
export type SyncedTable = (typeof SYNCED_TABLES)[number]

// Which columns are 0/1 locally but true/false in Postgres.
export const BOOLEAN_COLUMNS: Record<SyncedTable, string[]> = {
  books: ['is_default'],
  accounts: ['archived'],
  categories: ['hidden'],
  entries: [],
}
