-- Pawket: core ledger schema.
--
-- Every row belongs to one user (user_id) and row-level security lets people
-- see and change only their own rows. Money is stored in whole cents (bigint)
-- so totals never drift. Ids are uuids the app can generate offline.

-- ---------------------------------------------------------------- helpers

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Pup Parent',
  currency text not null default 'USD' check (char_length(currency) = 3),
  pup_style text not null default 'sticker' check (pup_style in ('sticker', 'animated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- books (separate ledgers)

create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default 'notebook',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index books_one_default on public.books (user_id) where is_default;

-- ---------------------------------------------------------------- accounts (where money lives)

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  kind text not null check (kind in ('cash', 'debit', 'credit', 'ewallet', 'savings')),
  icon text not null,
  starting_balance_cents bigint not null default 0,
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- ---------------------------------------------------------------- categories

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  -- key: the built-in category this came from (icon + dog-visit rules), null for custom ones
  key text,
  name text not null check (char_length(name) between 1 and 30),
  icon text not null,
  tint text not null check (tint in ('butter', 'mint', 'pink', 'blue', 'peach', 'cream')),
  sort_order int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- ---------------------------------------------------------------- entries (expenses + income)

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id uuid not null,
  category_id uuid not null,
  account_id uuid,
  type text not null check (type in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents > 0),
  note text not null default '' check (char_length(note) <= 200),
  occurred_at timestamptz not null default now(),
  -- path inside the private "receipts" storage bucket: <user_id>/<entry_id>.jpg
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- composite keys make sure an entry can only point at the same user's book/category/account
  foreign key (user_id, book_id) references public.books (user_id, id) on delete cascade,
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete restrict,
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete set null (account_id)
);
create index entries_user_time on public.entries (user_id, occurred_at desc);
create index entries_book on public.entries (book_id);
create index entries_user_category on public.entries (user_id, category_id);
create index entries_user_account on public.entries (user_id, account_id);

-- ---------------------------------------------------------------- wallet (game currency)

create table public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  biscuits int not null default 200 check (biscuits >= 0),
  kibble int not null default 0 check (kibble >= 0),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- updated_at triggers

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger books_updated before update on public.books for each row execute function public.set_updated_at();
create trigger accounts_updated before update on public.accounts for each row execute function public.set_updated_at();
create trigger categories_updated before update on public.categories for each row execute function public.set_updated_at();
create trigger entries_updated before update on public.entries for each row execute function public.set_updated_at();
create trigger wallets_updated before update on public.wallets for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- row-level security

alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.entries enable row level security;
alter table public.wallets enable row level security;

create policy "Own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "Own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Own books" on public.books for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own accounts" on public.accounts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own categories" on public.categories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own entries" on public.entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Biscuits are read-only from the app; they change through server functions
-- (rewards, purchases) so balances can't be edited directly.
create policy "Own wallet: read" on public.wallets for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- new-user setup

-- Every new user (guests included) starts with a profile, a default book,
-- three accounts, the built-in categories and a wallet.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.wallets (user_id) values (new.id);
  insert into public.books (user_id, name, is_default) values (new.id, 'Default', true);

  insert into public.accounts (user_id, name, kind, icon, sort_order) values
    (new.id, 'Cash', 'cash', 'salary', 0),
    (new.id, 'Debit Card', 'debit', 'phone', 1),
    (new.id, 'Credit Card', 'credit', 'shopping', 2);

  insert into public.categories (user_id, type, key, name, icon, tint, sort_order)
  select new.id, c.type, c.key, c.name, c.key, c.tint, c.ord
  from (values
    ('expense', 'food', 'Food', 'butter', 0),
    ('expense', 'groceries', 'Groceries', 'mint', 1),
    ('expense', 'shopping', 'Shopping', 'pink', 2),
    ('expense', 'transport', 'Transport', 'blue', 3),
    ('expense', 'coffee', 'Coffee', 'peach', 4),
    ('expense', 'fruit', 'Snacks', 'pink', 5),
    ('expense', 'household', 'Household', 'cream', 6),
    ('expense', 'games', 'Fun', 'mint', 7),
    ('expense', 'phone', 'Phone', 'blue', 8),
    ('expense', 'clothing', 'Clothing', 'pink', 9),
    ('expense', 'beauty', 'Beauty', 'peach', 10),
    ('expense', 'health', 'Health', 'mint', 11),
    ('expense', 'housing', 'Housing', 'butter', 12),
    ('expense', 'pets', 'Pets', 'peach', 13),
    ('expense', 'gifts', 'Gifts', 'pink', 14),
    ('expense', 'travel', 'Travel', 'blue', 15),
    ('income', 'salary', 'Salary', 'peach', 0),
    ('income', 'bonus', 'Bonus', 'butter', 1),
    ('income', 'freelance', 'Side Gig', 'blue', 2),
    ('income', 'investment', 'Investing', 'mint', 3),
    ('income', 'giftmoney', 'Gift Money', 'pink', 4),
    ('income', 'refund', 'Refund', 'mint', 5),
    ('income', 'rent', 'Rental', 'blue', 6),
    ('income', 'savings', 'Interest', 'peach', 7),
    ('income', 'other', 'Other', 'cream', 8)
  ) as c(type, key, name, tint, ord);

  return new;
end;
$$;

-- Only the auth system should run this.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- receipt photos

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/heic', 'image/webp']);

-- Files live under a folder named after the owner's user id.
create policy "Own receipts: read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own receipts: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own receipts: replace" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own receipts: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
