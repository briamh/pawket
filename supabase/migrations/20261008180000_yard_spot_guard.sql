-- profiles.yard is writable from the app, so a pup only counts as "out" when it is
-- within the player's spot count as well as owned (set_yard's formula).
create or replace function public._in_yard(p_uid uuid, p_dog text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.owned_pups o
    join public.profiles p on p.id = o.user_id
    join public.wallets w on w.user_id = o.user_id
    where o.user_id = p_uid and o.dog = p_dog
      and array_position(p.yard, p_dog) <= 3 + (w.level >= 5)::int + (w.level >= 10)::int + w.bought_spots
  );
$$;
