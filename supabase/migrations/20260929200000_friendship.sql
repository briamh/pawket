-- Friendship: feed visiting pups a treat (once per pup per day) to earn hearts.
-- Hearts make friendship levels (3, 8, 15, 25, 40 hearts); a level-up pays
-- Biscuits and a treat. Hearts fade after 3+ days away, but never below the
-- level already reached. The Dog-ex shows the pups you've actually met.

alter table public.pup_visits add column dog text;

create table public.friendships (
  user_id uuid not null references auth.users (id) on delete cascade,
  dog text not null,
  hearts int not null default 0 check (hearts >= 0),
  last_fed date,
  primary key (user_id, dog)
);
alter table public.friendships enable row level security;
create policy "Own friendships: read" on public.friendships for select to authenticated using (user_id = (select auth.uid()));

-- Treats can be bought too.
insert into public.shop_items (id, kind, price) values ('treat', 'supply', 15);

-- Hearts needed for each level (app/src/lib/pups.ts FRIEND_LEVELS matches).
create or replace function public._level(p_hearts int)
returns int
language sql
immutable
set search_path = ''
as $$
  select count(*)::int from unnest(array[3, 8, 15, 25, 40]) t where p_hearts >= t;
$$;

-- The fewest hearts a pup can fade to: the start of its current level.
create or replace function public._level_floor(p_hearts int)
returns int
language sql
immutable
set search_path = ''
as $$
  select max(t) from unnest(array[0, 3, 8, 15, 25, 40]) t where t <= p_hearts;
$$;

-- ---------------------------------------------------------------- visits now remember which pup came

-- p_dogs: today's pups in arrival order (the app's dogsForDay). The server
-- records them so feeding can check the pup really visited.
-- ponytail: the app picks the pups, so a tampered app could feed any pup;
-- that only changes its own collection, never Biscuits beyond the daily caps.
drop function public.claim_visits(text);
create or replace function public.claim_visits(p_tz text, p_dogs text[] default '{}')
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

  -- Name today's visitors in arrival order (first entry per category), like the app does.
  update public.pup_visits v
  set dog = p_dogs[r.n]
  from (
    select pv.category_id, row_number() over (order by (
      select min(e.created_at) from public.entries e
      where e.user_id = v_uid and e.category_id = pv.category_id and e.type = 'expense'
        and (e.occurred_at at time zone p_tz)::date = v_today
    )) as n
    from public.pup_visits pv
    where pv.user_id = v_uid and pv.day = v_today
  ) r
  where v.user_id = v_uid and v.day = v_today and v.category_id = r.category_id
    and v.dog is null and p_dogs[r.n] is not null;

  return v_balance;
end;
$$;

-- ---------------------------------------------------------------- feeding

-- Give a pup that visited today a treat: +1 heart and +2 Biscuits, once per
-- pup per day. Reaching a new level pays level × 25 Biscuits and a treat.
create or replace function public.feed_pup(p_dog text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone p_tz)::date;
  v_before int;
  v_hearts int;
  v_level int;
  v_up boolean;
  w record;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.wallets where user_id = v_uid and kibble >= 1 for update;
  if not found then
    raise exception 'no treats';
  end if;
  if not exists (select 1 from public.pup_visits where user_id = v_uid and day = v_today and dog = p_dog) then
    raise exception 'that pup is not visiting today';
  end if;

  insert into public.friendships (user_id, dog) values (v_uid, p_dog) on conflict do nothing;
  select hearts into v_before from public.friendships where user_id = v_uid and dog = p_dog
    and (last_fed is null or last_fed < v_today) for update;
  if not found then
    raise exception 'already fed today';
  end if;

  v_hearts := v_before + 1;
  v_level := public._level(v_hearts);
  v_up := v_level > public._level(v_before);
  update public.friendships set hearts = v_hearts, last_fed = v_today where user_id = v_uid and dog = p_dog;
  update public.wallets
  set kibble = kibble - 1 + (case when v_up then 1 else 0 end),
      biscuits = biscuits + 2 + (case when v_up then v_level * 25 else 0 end)
  where user_id = v_uid
  returning * into w;

  return jsonb_build_object('dog', p_dog, 'hearts', v_hearts, 'level', v_level, 'level_up', v_up,
    'treats', w.kibble, 'biscuits', w.biscuits, 'last_fed', v_today);
end;
$$;

-- ---------------------------------------------------------------- fading, when you come back after 3+ days

create or replace function public._count_day(p_uid uuid, p_today date, p_kind text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_prev date;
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

  -- Back after 3+ days away: pups lose a heart per 3 days missed, down to their level's start.
  select max(day) into v_prev from public.day_marks where user_id = p_uid and day < p_today;
  if p_today - v_prev - 1 >= 3 then
    update public.friendships
    set hearts = greatest(public._level_floor(hearts), hearts - (p_today - v_prev - 1) / 3)
    where user_id = p_uid;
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

-- ---------------------------------------------------------------- buying supplies (dog sitters, treats)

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
    if p_item = 'sitter' and (select sitters from public.wallets where user_id = v_uid) >= 2 then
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
    update public.wallets
    set sitters = sitters + (case when p_item = 'sitter' then 1 else 0 end),
        kibble = kibble + (case when p_item = 'treat' then 1 else 0 end)
    where user_id = v_uid;
  else
    insert into public.owned_items (user_id, item_id) values (v_uid, p_item);
  end if;
  return v_balance;
end;
$$;

revoke execute on function public._level(int) from public, anon, authenticated;
revoke execute on function public._level_floor(int) from public, anon, authenticated;
revoke execute on function public._count_day(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.claim_visits(text, text[]) from public, anon;
revoke execute on function public.feed_pup(text, text) from public, anon;
grant execute on function public.claim_visits(text, text[]) to authenticated;
grant execute on function public.feed_pup(text, text) to authenticated;
