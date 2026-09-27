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
- A private `receipts` storage bucket; each person's photos live in a folder named after their user id.

Money is stored in whole cents (`amount_cents`), never as decimals.

## Auth settings (dashboard)

Authentication → Sign In / Providers → **Allow anonymous sign-ins** must be on,
so the app can start people as guests. Linking Apple, Google or email comes later.
