-- Offline sync support for the ledger tables.
--
-- Phones keep their own copy of the ledger and sync changes both ways:
-- * rows are never hard-deleted by the app; deleted_at marks them so the
--   deletion can reach every device,
-- * updated_at is always stamped by the server (inserts too), so "give me
--   everything changed since X" is reliable no matter the phone's clock,
-- * (user_id, updated_at) indexes make those catch-up queries cheap.

alter table public.books add column deleted_at timestamptz;
alter table public.accounts add column deleted_at timestamptz;
alter table public.categories add column deleted_at timestamptz;
alter table public.entries add column deleted_at timestamptz;

-- Stamp updated_at on insert as well as update.
drop trigger books_updated on public.books;
drop trigger accounts_updated on public.accounts;
drop trigger categories_updated on public.categories;
drop trigger entries_updated on public.entries;
create trigger books_updated before insert or update on public.books for each row execute function public.set_updated_at();
create trigger accounts_updated before insert or update on public.accounts for each row execute function public.set_updated_at();
create trigger categories_updated before insert or update on public.categories for each row execute function public.set_updated_at();
create trigger entries_updated before insert or update on public.entries for each row execute function public.set_updated_at();

create index books_user_updated on public.books (user_id, updated_at);
create index accounts_user_updated on public.accounts (user_id, updated_at);
create index categories_user_updated on public.categories (user_id, updated_at);
create index entries_user_updated on public.entries (user_id, updated_at);
