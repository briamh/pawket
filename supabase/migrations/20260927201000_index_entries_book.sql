-- Cover the (user_id, book_id) foreign key so book lookups and cascades stay fast.
drop index if exists public.entries_book;
create index entries_user_book on public.entries (user_id, book_id);
