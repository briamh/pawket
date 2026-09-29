-- The yard: pup visits, Biscuit rewards, the Pup Closet and the Yard Shop.
--
-- Biscuits only change inside the functions below (the wallet stays read-only
-- to the app), so a balance can't be edited from a phone.

-- How the yard looks: the chosen backdrop, and each pup's outfit
-- ({"samoyed": {"head": "crown"}}). The app only draws items the user owns,
-- so writing an unowned item here gets nothing.
alter table public.profiles
  add column backdrop text not null default 'garden',
  add column outfits jsonb not null default '{}';

-- Prices live on the server so it decides what things cost.
-- (app/src/lib/pups.ts lists the same items with their names.)
create table public.shop_items (
  id text primary key,
  kind text not null check (kind in ('outfit', 'backdrop')),
  price int not null check (price >= 0)
);
insert into public.shop_items (id, kind, price) values
  ('sunglasses', 'outfit', 0),
  ('partyhat', 'outfit', 0),
  ('beanie', 'outfit', 0),
  ('flowercrown', 'outfit', 0),
  ('bowtie', 'outfit', 0),
  ('scarf', 'outfit', 0),
  ('wizardhat', 'outfit', 250),
  ('crown', 'outfit', 400),
  ('garden', 'backdrop', 0),
  ('beach', 'backdrop', 150),
  ('sakura', 'backdrop', 300),
  ('snow', 'backdrop', 450);

-- Things bought with Biscuits (free items are owned by everyone and aren't listed).
create table public.owned_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- One row per rewarded visit: at most 3 a day, one per expense category.
create table public.pup_visits (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  category_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day, category_id)
);

alter table public.shop_items enable row level security;
alter table public.owned_items enable row level security;
alter table public.pup_visits enable row level security;

create policy "Shop: read" on public.shop_items for select to authenticated using (true);
create policy "Own items: read" on public.owned_items for select to authenticated using (user_id = (select auth.uid()));
create policy "Own visits: read" on public.pup_visits for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- rewards

-- Pays for today's pup visits: the first three expense categories logged
-- today (in the phone's time zone) each bring a pup and 5 Biscuits.
-- Safe to call any number of times. Returns the Biscuit balance.
create or replace function public.claim_visits(p_tz text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone p_tz)::date;
  v_balance int;
  v_added int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;

  -- Locking the wallet serialises claims, so two at once can't pass the limit of 3.
  select biscuits into v_balance from public.wallets where user_id = v_uid for update;

  with new_visits as (
    select e.category_id, min(e.created_at) as first_at
    from public.entries e
    where e.user_id = v_uid
      and e.type = 'expense'
      and e.deleted_at is null
      and (e.occurred_at at time zone p_tz)::date = v_today
      and not exists (
        select 1 from public.pup_visits v
        where v.user_id = v_uid and v.day = v_today and v.category_id = e.category_id
      )
    group by e.category_id
    order by first_at
    limit greatest(0, 3 - (select count(*) from public.pup_visits v where v.user_id = v_uid and v.day = v_today))
  ), inserted as (
    insert into public.pup_visits (user_id, day, category_id)
    select v_uid, v_today, category_id from new_visits
    on conflict do nothing
    returning 1
  )
  select count(*) into v_added from inserted;

  if v_added > 0 then
    update public.wallets set biscuits = biscuits + 5 * v_added where user_id = v_uid returning biscuits into v_balance;
  end if;
  return v_balance;
end;
$$;

-- Buys an outfit or backdrop. Buying something already owned (or free) costs
-- nothing. Returns the Biscuit balance.
create or replace function public.buy_item(p_item text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_price int;
  v_balance int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  select price into v_price from public.shop_items where id = p_item;
  if v_price is null then
    raise exception 'unknown item %', p_item;
  end if;

  select biscuits into v_balance from public.wallets where user_id = v_uid for update;
  if v_price = 0 or exists (select 1 from public.owned_items where user_id = v_uid and item_id = p_item) then
    return v_balance;
  end if;
  if v_balance < v_price then
    raise exception 'not enough biscuits';
  end if;

  update public.wallets set biscuits = biscuits - v_price where user_id = v_uid returning biscuits into v_balance;
  insert into public.owned_items (user_id, item_id) values (v_uid, p_item);
  return v_balance;
end;
$$;

revoke execute on function public.claim_visits(text) from public, anon;
revoke execute on function public.buy_item(text) from public, anon;
grant execute on function public.claim_visits(text) to authenticated;
grant execute on function public.buy_item(text) to authenticated;
