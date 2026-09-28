-- Money features: repeating entries, budgets, transfers between accounts,
-- and savings plans. Same rules as the ledger tables: every row is owned by
-- one user (row-level security), money is in whole cents, the server stamps
-- updated_at, and deletions are soft (deleted_at) so they sync to every device.

-- ---------------------------------------------------------------- repeating entries

create table public.recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id uuid not null,
  category_id uuid not null,
  account_id uuid,
  type text not null check (type in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents > 0),
  note text not null default '' check (char_length(note) <= 200),
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  -- the next date an entry is due; phones create entries up to today and move this forward
  next_date date not null,
  end_date date,
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, id),
  foreign key (user_id, book_id) references public.books (user_id, id) on delete cascade,
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete restrict,
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete set null (account_id)
);
create index recurring_user_updated on public.recurring (user_id, updated_at);
create index recurring_user_book on public.recurring (user_id, book_id);
create index recurring_user_category on public.recurring (user_id, category_id);
create index recurring_user_account on public.recurring (user_id, account_id);

-- Entries created by a repeating rule remember it.
alter table public.entries add column recurring_id uuid;
alter table public.entries
  add constraint entries_user_id_recurring_id_fkey
  foreign key (user_id, recurring_id) references public.recurring (user_id, id) on delete set null (recurring_id);
create index entries_user_recurring on public.entries (user_id, recurring_id);

-- ---------------------------------------------------------------- budgets (monthly)

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- null = the overall monthly budget; otherwise a limit for one category
  category_id uuid,
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete cascade
);
create index budgets_user_updated on public.budgets (user_id, updated_at);
create index budgets_user_category on public.budgets (user_id, category_id);

-- ---------------------------------------------------------------- transfers between accounts

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_account_id uuid not null,
  to_account_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  note text not null default '' check (char_length(note) <= 200),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (from_account_id <> to_account_id),
  foreign key (user_id, from_account_id) references public.accounts (user_id, id) on delete cascade,
  foreign key (user_id, to_account_id) references public.accounts (user_id, id) on delete cascade
);
create index transfers_user_updated on public.transfers (user_id, updated_at);
create index transfers_user_from on public.transfers (user_id, from_account_id);
create index transfers_user_to on public.transfers (user_id, to_account_id);

-- ---------------------------------------------------------------- savings plans

create table public.savings_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  -- free: any amounts toward a goal; weekly52: week n saves n × step;
  -- daily365: tick off one step per day; monthly: step each month
  kind text not null check (kind in ('free', 'weekly52', 'daily365', 'monthly')),
  goal_cents bigint not null check (goal_cents > 0),
  step_cents bigint not null default 100 check (step_cents > 0),
  start_date date not null default current_date,
  dog text not null default 'corgi',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, id)
);
create index savings_plans_user_updated on public.savings_plans (user_id, updated_at);

create table public.savings_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null,
  amount_cents bigint not null check (amount_cents <> 0), -- negative = taken out
  -- for challenge plans: which week/day this ticks off
  slot int check (slot > 0),
  note text not null default '' check (char_length(note) <= 200),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (user_id, plan_id) references public.savings_plans (user_id, id) on delete cascade
);
create index savings_deposits_user_updated on public.savings_deposits (user_id, updated_at);
create index savings_deposits_user_plan on public.savings_deposits (user_id, plan_id);

-- ---------------------------------------------------------------- updated_at + security

create trigger recurring_updated before insert or update on public.recurring for each row execute function public.set_updated_at();
create trigger budgets_updated before insert or update on public.budgets for each row execute function public.set_updated_at();
create trigger transfers_updated before insert or update on public.transfers for each row execute function public.set_updated_at();
create trigger savings_plans_updated before insert or update on public.savings_plans for each row execute function public.set_updated_at();
create trigger savings_deposits_updated before insert or update on public.savings_deposits for each row execute function public.set_updated_at();

alter table public.recurring enable row level security;
alter table public.budgets enable row level security;
alter table public.transfers enable row level security;
alter table public.savings_plans enable row level security;
alter table public.savings_deposits enable row level security;

create policy "Own recurring" on public.recurring for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own budgets" on public.budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own transfers" on public.transfers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own savings plans" on public.savings_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own savings deposits" on public.savings_deposits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
