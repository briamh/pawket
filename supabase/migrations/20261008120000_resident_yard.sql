-- Resident yard: pups live in the yard and you choose who's out. Your Pawket
-- level (XP from days that count) unlocks yard spots and new friends.
-- Spec: docs/superpowers/specs/2026-10-08-resident-yard-and-growing-up-design.md
-- The numbers here must match app/src/lib/levels.ts.

alter table public.wallets
  add column xp int not null default 0,
  add column level int not null default 1,
  add column bought_spots int not null default 0 check (bought_spots between 0 and 3);

-- Which pups are out in the yard. New players start with the three starters.
alter table public.profiles add column yard text[] not null default '{samoyed,pug,shiba}';

-- The pups you have, and the stage each one is drawn at (Pup / Teen / Big dog).
create table public.owned_pups (
  user_id uuid not null references auth.users (id) on delete cascade,
  dog text not null,
  stage smallint not null default 1 check (stage between 1 and 3),
  source text not null check (source in ('starter', 'pick', 'milestone', 'met')),
  created_at timestamptz not null default now(),
  primary key (user_id, dog)
);

-- The breeds offered at each level-up, and which one was picked.
create table public.level_offers (
  user_id uuid not null references auth.users (id) on delete cascade,
  level int not null,
  options text[] not null,
  picked text,
  created_at timestamptz not null default now(),
  primary key (user_id, level)
);

alter table public.owned_pups enable row level security;
alter table public.level_offers enable row level security;
create policy "Own pups: read" on public.owned_pups for select to authenticated using (user_id = (select auth.uid()));
create policy "Own offers: read" on public.level_offers for select to authenticated using (user_id = (select auth.uid()));

-- Every new wallet (so every new player) owns the three starters.
create or replace function public._give_starters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.owned_pups (user_id, dog, source)
  select new.user_id, s, 'starter' from unnest(array['samoyed', 'pug', 'shiba']) s
  on conflict do nothing;
  return new;
end;
$$;
create trigger wallets_starters after insert on public.wallets for each row execute function public._give_starters();

-- ---------------------------------------------------------------- levels

-- Up to 3 breeds you don't own yet, rarer ones likelier at higher levels.
-- Rarities match DOGS in app/src/lib/pups.ts.
create or replace function public._offer_options(p_uid uuid, p_level int)
returns text[]
language sql
volatile
set search_path = ''
as $$
  -- weighted sample without replacement (Efraimidis–Spirakis)
  select coalesce(array_agg(dog), '{}') from (
    select b.dog
    from (values ('samoyed', 'Common'), ('pug', 'Common'), ('shiba', 'Uncommon'), ('corgi', 'Uncommon'),
      ('pomeranian', 'Rare'), ('dachshund', 'Rare'), ('husky', 'Rare'), ('golden', 'Uncommon'), ('beagle', 'Common'),
      ('frenchie', 'Rare'), ('poodle', 'Rare'), ('bernese', 'Legendary')) b (dog, rarity),
      lateral (select case b.rarity when 'Common' then 4 when 'Uncommon' then 3
        when 'Rare' then 1 + p_level / 4.0 else case when p_level >= 8 then 1 else 0 end end as w) wt
    where wt.w > 0 and not exists (select 1 from public.owned_pups o where o.user_id = p_uid and o.dog = b.dog)
    order by -ln(1 - random()) / wt.w
    limit 3
  ) s;
$$;

-- Adds XP. Each level crossed brings an offer of new friends (or, once you
-- own every breed, level × 20 Biscuits). Going from L to L+1 takes 50 × L.
create or replace function public._add_xp(p_uid uuid, p_xp int)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_xp int;
  v_level int;
  v_start int;
  v_options text[];
begin
  update public.wallets set xp = xp + p_xp where user_id = p_uid returning xp, level into v_xp, v_level;
  v_start := v_level;
  while v_xp >= 25 * (v_level + 1) * v_level loop
    v_level := v_level + 1;
    v_options := public._offer_options(p_uid, v_level);
    if cardinality(v_options) > 0 then
      insert into public.level_offers (user_id, level, options) values (p_uid, v_level, v_options) on conflict do nothing;
    else
      update public.wallets set biscuits = biscuits + v_level * 20 where user_id = p_uid;
    end if;
  end loop;
  if v_level > v_start then
    update public.wallets set level = v_level where user_id = p_uid;
  end if;
  return jsonb_build_object('xp', v_xp, 'level', v_level, 'levels_gained', v_level - v_start);
end;
$$;

-- Counting a day now also pays XP: 10, plus 25 / 50 / 100 on 3 / 7 / 30-day streaks.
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

  perform public._add_xp(p_uid, 10 + case v_streak when 3 then 25 when 7 then 50 when 30 then 100 else 0 end);

  return jsonb_build_object('streak', v_streak, 'slot', v_slot, 'treats', v_treats, 'biscuits', v_biscuits, 'sitter', v_sitters > 0);
end;
$$;

-- Milestone pups also join your pups, and a month under budget pays 100 XP (once).
create or replace function public._check_unlocks(p_uid uuid, p_today date, p_tz text)
returns text[]
language plpgsql
set search_path = ''
as $$
declare
  v_streak int := public._streak(p_uid, p_today);
  v_month date := date_trunc('month', p_today)::date;
  v_earned text[] := '{}';
  v_new text[];
begin
  if v_streak >= 7 then v_earned := v_earned || 'golden'::text; end if;
  if v_streak >= 30 then v_earned := v_earned || 'bernese'::text; end if;
  if (select count(*) from public.entries where user_id = p_uid and deleted_at is null) >= 50 then
    v_earned := v_earned || 'beagle'::text;
  end if;
  if (select count(*) from public.friendships where user_id = p_uid and hearts >= 15) >= 3 then
    v_earned := v_earned || 'poodle'::text;
  end if;
  if exists (
    select 1
    from public.budgets b,
      lateral (
        select count(*) as n, coalesce(sum(e.amount_cents), 0) as spent
        from public.entries e
        where e.user_id = p_uid and e.type = 'expense' and e.deleted_at is null
          and (e.occurred_at at time zone p_tz)::date >= (v_month - interval '1 month')::date
          and (e.occurred_at at time zone p_tz)::date < v_month
      ) last_month
    where b.user_id = p_uid and b.category_id is null and b.deleted_at is null
      and last_month.n >= 10 and last_month.spent <= b.amount_cents
  ) then
    v_earned := v_earned || 'frenchie'::text;
    insert into public.daily_bonuses (user_id, day, kind)
    values (p_uid, (v_month - interval '1 month')::date, 'budget:' || to_char(v_month - interval '1 month', 'YYYY-MM'))
    on conflict do nothing;
    if found then
      perform public._add_xp(p_uid, 100);
    end if;
  end if;

  insert into public.owned_pups (user_id, dog, source)
  select p_uid, k, 'milestone' from unnest(v_earned) k
  on conflict do nothing;

  with inserted as (
    insert into public.unlocks (user_id, key)
    select p_uid, k from unnest(v_earned) k
    on conflict do nothing
    returning key
  )
  select coalesce(array_agg(key), '{}') into v_new from inserted;
  return v_new;
end;
$$;

-- ---------------------------------------------------------------- the yard

-- Choose who's out: only pups you own, no repeats, no more than your spots.
create or replace function public.set_yard(p_dogs text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_spots int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  p_dogs := coalesce(p_dogs, '{}');
  if exists (
    select 1 from unnest(p_dogs) d
    where not exists (select 1 from public.owned_pups o where o.user_id = v_uid and o.dog = d)
  ) then
    raise exception 'not your pup';
  end if;
  if (select count(distinct d) from unnest(p_dogs) d) <> cardinality(p_dogs) then
    raise exception 'duplicate pup';
  end if;
  select 3 + (level >= 5)::int + (level >= 10)::int + bought_spots into v_spots from public.wallets where user_id = v_uid;
  if cardinality(p_dogs) > v_spots then
    raise exception 'only % spots', v_spots;
  end if;
  update public.profiles set yard = p_dogs where id = v_uid;
  return p_dogs;
end;
$$;

-- A pup you own that's out in the yard (profiles.yard is app-writable, so
-- both checks matter: listing a pup you don't own gets nothing).
create or replace function public._in_yard(p_uid uuid, p_dog text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.owned_pups o join public.profiles p on p.id = o.user_id
    where o.user_id = p_uid and o.dog = p_dog and p_dog = any (p.yard)
  );
$$;

-- Feeding: any pup that's out (it no longer has to have visited today).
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
  if not public._in_yard(v_uid, p_dog) then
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
    'treats', w.kibble, 'biscuits', w.biscuits, 'last_fed', v_today,
    'unlocked', to_jsonb(public._check_unlocks(v_uid, v_today, p_tz)));
end;
$$;

-- Patting: +1 Biscuit for the first pat of each pup that's out, once a day.
create or replace function public.pet_pup(p_dog text, p_tz text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone p_tz)::date;
  v_balance int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  if not public._in_yard(v_uid, p_dog) then
    return null;
  end if;
  insert into public.daily_bonuses (user_id, day, kind) values (v_uid, v_today, 'pet:' || p_dog)
  on conflict do nothing;
  if not found then
    return null;
  end if;
  update public.wallets set biscuits = biscuits + 1 where user_id = v_uid returning biscuits into v_balance;
  return v_balance;
end;
$$;

-- ---------------------------------------------------------------- existing players

-- Pups you've met come first (they become your yard), then the starters and milestone pups.
insert into public.owned_pups (user_id, dog, source, created_at)
select user_id, dog, 'met', min(created_at) from public.pup_visits where dog is not null group by user_id, dog
on conflict do nothing;
insert into public.owned_pups (user_id, dog, source)
select w.user_id, s, 'starter' from public.wallets w cross join unnest(array['samoyed', 'pug', 'shiba']) s
on conflict do nothing;
insert into public.owned_pups (user_id, dog, source)
select user_id, key, 'milestone' from public.unlocks
on conflict do nothing;

update public.profiles p
set yard = coalesce((
  select array_agg(dog) from (
    select o.dog from public.owned_pups o
    where o.user_id = p.id
    order by (o.source = 'met') desc, o.created_at, o.dog
    limit 3
  ) first3
), '{}');

-- XP for the days already counted (no back-dated offers).
update public.wallets w
set xp = 10 * (select count(*) from public.day_marks d where d.user_id = w.user_id);
update public.wallets
set level = floor((1 + sqrt(1 + 4 * xp / 25.0)) / 2)::int;

revoke execute on function public._give_starters() from public, anon, authenticated;
revoke execute on function public._offer_options(uuid, int) from public, anon, authenticated;
revoke execute on function public._add_xp(uuid, int) from public, anon, authenticated;
revoke execute on function public._in_yard(uuid, text) from public, anon, authenticated;
revoke execute on function public._count_day(uuid, date, text) from public, anon, authenticated;
revoke execute on function public._check_unlocks(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.set_yard(text[]) from public, anon;
grant execute on function public.set_yard(text[]) to authenticated;
