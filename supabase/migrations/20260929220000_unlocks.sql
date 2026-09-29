-- Milestone pups: five breeds join the visit pool once you earn them.
--   golden   7-day Paw Streak
--   beagle   50 entries logged
--   frenchie last full month under the overall budget (at least 10 expenses)
--   poodle   3 pups at friendship level 3 (15+ hearts)
--   bernese  30-day Paw Streak
-- Checked whenever claim_day or feed_pup runs; each returns what it just unlocked.

create table public.unlocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.unlocks enable row level security;
create policy "Own unlocks: read" on public.unlocks for select to authenticated using (user_id = (select auth.uid()));

-- Unlocks anything newly earned and returns its keys (empty if nothing new).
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
  end if;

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

-- claim_day and feed_pup now also report new unlocks.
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
  select sitters into v_sitters from public.wallets where user_id = v_uid for update;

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
  return public._streak_state(v_uid, v_today, v_paid)
    || jsonb_build_object('unlocked', to_jsonb(public._check_unlocks(v_uid, v_today, p_tz)));
end;
$$;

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
    'treats', w.kibble, 'biscuits', w.biscuits, 'last_fed', v_today,
    'unlocked', to_jsonb(public._check_unlocks(v_uid, v_today, p_tz)));
end;
$$;

revoke execute on function public._check_unlocks(uuid, date, text) from public, anon, authenticated;
