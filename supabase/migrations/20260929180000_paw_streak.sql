-- Paw Streak: a day counts when you log anything (or tap No-spend, at most
-- twice in any 7 days). Counted days pay the week's check-in reward: treats
-- (the wallet's kibble) and Biscuits. Dog sitters (streak freezes, max 2)
-- cover missed days automatically. Everything is paid by the functions below;
-- the wallet stays read-only to the app.

alter table public.wallets add column sitters int not null default 0 check (sitters between 0 and 2);

create table public.day_marks (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('logged', 'no_spend', 'sitter')),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.day_marks enable row level security;
create policy "Own day marks: read" on public.day_marks for select to authenticated using (user_id = (select auth.uid()));

-- Dog sitters can be bought (at most 2 held).
alter table public.shop_items drop constraint shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check check (kind in ('outfit', 'backdrop', 'supply'));
insert into public.shop_items (id, kind, price) values ('sitter', 'supply', 60);

-- ---------------------------------------------------------------- helpers (not callable from the app)

-- Consecutive counted days ending today, or yesterday if today isn't counted yet.
create or replace function public._streak(p_uid uuid, p_today date)
returns int
language sql
stable
set search_path = ''
as $$
  with runs as (
    select day, day + (row_number() over (order by day desc))::int as run
    from public.day_marks
    where user_id = p_uid and day <= p_today
  )
  select coalesce(count(*), 0)::int
  from runs
  where run = (select run from runs order by day desc limit 1)
    and (select max(day) from runs) >= p_today - 1;
$$;

-- Everything the app shows about the streak, as one object.
create or replace function public._streak_state(p_uid uuid, p_today date, p_paid jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'streak', public._streak(p_uid, p_today),
    'today', (select kind from public.day_marks where user_id = p_uid and day = p_today),
    'no_spend_left', 2 - (select count(*) from public.day_marks
                          where user_id = p_uid and kind = 'no_spend' and day > p_today - 7),
    'biscuits', w.biscuits,
    'treats', w.kibble,
    'sitters', w.sitters,
    'paid', p_paid
  )
  from public.wallets w
  where w.user_id = p_uid;
$$;

-- Counts today and pays its check-in reward. The reward follows the day of
-- the streak's week (day 7 is the big one), plus streak milestones.
create or replace function public._count_day(p_uid uuid, p_today date, p_kind text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_streak int;
  v_slot int;
  v_treats int;
  v_biscuits int;
  v_sitters int := 0;
begin
  insert into public.day_marks (user_id, day, kind) values (p_uid, p_today, p_kind)
  on conflict do nothing;
  if not found then
    return null; -- already counted and paid
  end if;

  v_streak := public._streak(p_uid, p_today);
  v_slot := (v_streak - 1) % 7 + 1;
  v_treats := (array[1, 1, 2, 1, 2, 1, 3])[v_slot];
  v_biscuits := (array[0, 10, 0, 20, 0, 30, 50])[v_slot];
  if v_streak in (3, 7, 14, 30, 60, 100, 365) then
    v_biscuits := v_biscuits + v_streak * 2;
    v_sitters := 1;
  end if;

  update public.wallets
  set kibble = kibble + v_treats,
      biscuits = biscuits + v_biscuits,
      sitters = least(2, sitters + v_sitters)
  where user_id = p_uid;

  return jsonb_build_object('streak', v_streak, 'slot', v_slot, 'treats', v_treats, 'biscuits', v_biscuits, 'sitter', v_sitters > 0);
end;
$$;

-- ---------------------------------------------------------------- app functions

-- Called after every sync (safe to repeat). Lets dog sitters cover missed
-- days, counts today if anything was logged today, and returns the streak.
create or replace function public.claim_day(p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone p_tz)::date;
  v_last date;
  v_missed int;
  v_sitters int;
  v_paid jsonb;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  -- lock the wallet so two calls at once can't both pay
  select sitters into v_sitters from public.wallets where user_id = v_uid for update;

  -- dog sitters cover past missed days, if there are enough of them
  select max(day) into v_last from public.day_marks where user_id = v_uid and day < v_today;
  v_missed := v_today - v_last - 1;
  if v_missed between 1 and v_sitters then
    insert into public.day_marks (user_id, day, kind)
    select v_uid, d::date, 'sitter' from generate_series(v_last + 1, v_today - 1, interval '1 day') d
    on conflict do nothing;
    update public.wallets set sitters = sitters - v_missed where user_id = v_uid;
  end if;

  if exists (
    select 1 from public.entries
    where user_id = v_uid and deleted_at is null and (occurred_at at time zone p_tz)::date = v_today
  ) then
    v_paid := public._count_day(v_uid, v_today, 'logged');
  end if;
  return public._streak_state(v_uid, v_today, v_paid);
end;
$$;

-- "I didn't spend anything today": counts the day, at most twice in 7 days.
create or replace function public.mark_no_spend(p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone p_tz)::date;
  v_paid jsonb;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.wallets where user_id = v_uid for update;
  if (select count(*) from public.day_marks where user_id = v_uid and kind = 'no_spend' and day > v_today - 7) >= 2 then
    raise exception 'no-spend limit reached';
  end if;
  v_paid := public._count_day(v_uid, v_today, 'no_spend');
  return public._streak_state(v_uid, v_today, v_paid);
end;
$$;

-- Buying: supplies (dog sitters) stack in the wallet; everything else is owned once.
create or replace function public.buy_item(p_item text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_price int;
  v_kind text;
  v_balance int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  select price, kind into v_price, v_kind from public.shop_items where id = p_item;
  if v_price is null then
    raise exception 'unknown item %', p_item;
  end if;

  select biscuits into v_balance from public.wallets where user_id = v_uid for update;
  if v_kind = 'supply' then
    if (select sitters from public.wallets where user_id = v_uid) >= 2 then
      raise exception 'already holding 2 dog sitters';
    end if;
  elsif v_price = 0 or exists (select 1 from public.owned_items where user_id = v_uid and item_id = p_item) then
    return v_balance;
  end if;
  if v_balance < v_price then
    raise exception 'not enough biscuits';
  end if;

  update public.wallets set biscuits = biscuits - v_price where user_id = v_uid returning biscuits into v_balance;
  if v_kind = 'supply' then
    update public.wallets set sitters = sitters + 1 where user_id = v_uid;
  else
    insert into public.owned_items (user_id, item_id) values (v_uid, p_item);
  end if;
  return v_balance;
end;
$$;

revoke execute on function public._streak(uuid, date) from public, anon, authenticated;
revoke execute on function public._streak_state(uuid, date, jsonb) from public, anon, authenticated;
revoke execute on function public._count_day(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.claim_day(text) from public, anon;
revoke execute on function public.mark_no_spend(text) from public, anon;
grant execute on function public.claim_day(text) to authenticated;
grant execute on function public.mark_no_spend(text) to authenticated;
