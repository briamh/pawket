-- Resident yard step 2: choose a pup from a level-up offer, and buy yard spots.
-- Both claim their row in one update … returning, so a double tap can't pick or pay twice.

-- Pick a pup from your offer for p_level. A null p_dog takes 🦴 level × 20 instead,
-- allowed only once every pup in the offer is already yours (overlapping offers).
create or replace function public.pick_pup(p_level int, p_dog text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_offer public.level_offers%rowtype;
  v_biscuits int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  select * into v_offer from public.level_offers where user_id = v_uid and level = p_level;
  if not found then
    raise exception 'no offer';
  end if;
  if v_offer.picked is not null then
    raise exception 'already picked';
  end if;

  if p_dog is null then
    if exists (
      select 1 from unnest(v_offer.options) d
      where not exists (select 1 from public.owned_pups o where o.user_id = v_uid and o.dog = d)
    ) then
      raise exception 'choose a pup';
    end if;
    update public.level_offers set picked = 'biscuits' where user_id = v_uid and level = p_level and picked is null;
    if not found then
      raise exception 'already picked';
    end if;
    update public.wallets set biscuits = biscuits + p_level * 20 where user_id = v_uid returning biscuits into v_biscuits;
    return jsonb_build_object('biscuits', v_biscuits);
  end if;

  if not p_dog = any (v_offer.options) then
    raise exception 'not offered';
  end if;
  if exists (select 1 from public.owned_pups where user_id = v_uid and dog = p_dog) then
    raise exception 'already yours';
  end if;
  update public.level_offers set picked = p_dog where user_id = v_uid and level = p_level and picked is null;
  if not found then
    raise exception 'already picked';
  end if;
  insert into public.owned_pups (user_id, dog, source) values (v_uid, p_dog, 'pick');
  -- out in the yard straight away if there's a free spot (set_yard's formula)
  update public.profiles p set yard = p.yard || p_dog
  from public.wallets w
  where p.id = v_uid and w.user_id = v_uid
    and cardinality(p.yard) < 3 + (w.level >= 5)::int + (w.level >= 10)::int + w.bought_spots;
  return jsonb_build_object('dog', p_dog, 'in_yard', found);
end;
$$;

-- Buy the next yard spot: 300, 600 then 1,000 Biscuits, 3 at most.
create or replace function public.buy_spot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_biscuits int;
  v_bought int;
begin
  if v_uid is null then
    raise exception 'not signed in';
  end if;
  update public.wallets
  set biscuits = biscuits - (array[300, 600, 1000])[bought_spots + 1], bought_spots = bought_spots + 1
  where user_id = v_uid and bought_spots < 3 and biscuits >= (array[300, 600, 1000])[bought_spots + 1]
  returning biscuits, bought_spots into v_biscuits, v_bought;
  if not found then
    if (select bought_spots from public.wallets where user_id = v_uid) >= 3 then
      raise exception 'all spots bought';
    end if;
    raise exception 'not enough biscuits';
  end if;
  return jsonb_build_object('biscuits', v_biscuits, 'bought_spots', v_bought);
end;
$$;

revoke execute on function public.pick_pup(int, text) from public, anon;
grant execute on function public.pick_pup(int, text) to authenticated;
revoke execute on function public.buy_spot() from public, anon;
grant execute on function public.buy_spot() to authenticated;
