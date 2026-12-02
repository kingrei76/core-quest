-- Reading notes for book-club read-throughs: jot thoughts mid-book without
-- "finishing" it. Many per member per book. Public like the other club_* tables.
create table if not exists public.club_notes (
  id uuid primary key default gen_random_uuid(),
  series_id text not null references public.club_series(id) on delete cascade,
  member_id uuid not null references public.club_members(id) on delete cascade,
  book_idx int not null check (book_idx >= 0),
  place text check (place is null or char_length(place) <= 60),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists club_notes_member_book on public.club_notes (member_id, book_idx);

alter table public.club_notes enable row level security;
drop policy if exists "club_notes public all" on public.club_notes;
create policy "club_notes public all" on public.club_notes
  for all to anon, authenticated using (true) with check (true);

do $$ begin alter publication supabase_realtime add table public.club_notes;
exception when duplicate_object then null; end $$;
