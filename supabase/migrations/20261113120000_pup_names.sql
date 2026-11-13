-- Your own names for your pups ({ dog id: name }). Cosmetic, so the app writes it
-- directly, like outfits.
alter table public.profiles add column pup_names jsonb not null default '{}'::jsonb;
