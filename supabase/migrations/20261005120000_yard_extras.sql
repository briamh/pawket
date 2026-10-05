-- Small yard rewards from the mockup: +1 Biscuit for the first pat of each
-- visiting pup a day, and +2 the first time income is logged each day.
-- Paid once per day each (never per entry), so junk entries earn nothing.

create table public.daily_bonuses (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null, -- 'income' or 'pet:<dog>'
  primary key (user_id, day, kind)
);
-- No policies: only the functions below read or write it.
alter table public.daily_bonuses enable row level security;

-- Pat a pup that visited today. Returns the new Biscuit balance, or null if
-- nothing was paid (already patted today, or not a visitor).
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
  if not exists (select 1 from public.pup_visits where user_id = v_uid and day = v_today and dog = p_dog) then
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

-- +2 Biscuits once a day when any income was logged today. Safe to repeat.
-- Returns the new balance, or null if nothing was paid.
create or replace function public.claim_income(p_tz text)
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
  if not exists (
    select 1 from public.entries
    where user_id = v_uid and type = 'income' and deleted_at is null
      and (occurred_at at time zone p_tz)::date = v_today
  ) then
    return null;
  end if;
  insert into public.daily_bonuses (user_id, day, kind) values (v_uid, v_today, 'income')
  on conflict do nothing;
  if not found then
    return null;
  end if;
  update public.wallets set biscuits = biscuits + 2 where user_id = v_uid returning biscuits into v_balance;
  return v_balance;
end;
$$;

revoke execute on function public.pet_pup(text, text) from public, anon;
revoke execute on function public.claim_income(text) from public, anon;
grant execute on function public.pet_pup(text, text) to authenticated;
grant execute on function public.claim_income(text) to authenticated;
