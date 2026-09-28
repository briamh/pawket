# Pawket database (Supabase)

Hosted project: **pawket** (`zavrojhyxlqpttfppuiz`, us-east-1, free plan).

`migrations/` holds every change to the database, in order. They have already
been applied to the hosted project; new changes go in a new, later-dated file
(never edit one that has been applied).

## What's in it

- `profiles`, `books`, `accounts`, `categories`, `entries`, `wallets`, each row owned by a user.
- Row-level security on every table: people can only read and change their own rows.
  Wallet balances are read-only from the app (rewards and purchases will go through server functions).
- A trigger gives every new user (guests included) a profile, a default book,
  Cash / Debit / Credit accounts, the built-in categories and 200 Biscuits.
- `recurring` (repeating entries), `budgets` (monthly overall + per category), `transfers`
  between accounts, `savings_plans` and `savings_deposits`. Entries made by a repeating rule
  keep its id in `entries.recurring_id`; phones generate them with an id derived from
  the rule + date, so two devices never create the same payment twice.
- A private `receipts` storage bucket; each person's photos live in a folder named after their user id.

Money is stored in whole cents (`amount_cents`), never as decimals.

## How phones sync

Each phone keeps its own copy of the ledger (SQLite, `app/src/db`) so logging
works offline. Changes go into a local outbox and are uploaded with upserts;
then the phone downloads every row whose `updated_at` is newer than its last
sync. To make that reliable:

- the server stamps `updated_at` on every insert and update (trigger), so
  phone clocks don't matter,
- nothing is hard-deleted by the app: `deleted_at` marks deletions so they
  reach every device,
- `(user_id, updated_at)` indexes keep the catch-up queries fast.

## Auth settings (dashboard)

Authentication → Sign In / Providers → **Allow anonymous sign-ins** must be on,
so the app can start people as guests. Linking Apple, Google or email comes later.
