-- Book club read-throughs (first series: Cradle). PUBLIC (unauthenticated) like
-- bark-to-boat: anyone with the /cradle link can read + write members, survey
-- entries and quotes with the anon key. Series-aware so future series reuse it.
--
-- The one secret: each book's level (Lindon's advancement) stays SEALED until every
-- member has finished that book. club_books is therefore NOT readable by anon;
-- the page reads it through club_books_view(), which blanks level + colours for
-- sealed books. Reveals are sticky (revealed_at), set by a trigger on members.

create table if not exists public.club_series (
  id text primary key,
  name text not null,
  subtitle text,
  created_at timestamptz not null default now()
);

create table if not exists public.club_books (
  series_id text not null references public.club_series(id) on delete cascade,
  idx int not null check (idx >= 0),
  title text not null,
  level text not null,
  colors text[] not null default '{}',
  revealed_at timestamptz,
  primary key (series_id, idx)
);

-- current_idx = index of the book the member is reading now; = book count when done.
create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  series_id text not null references public.club_series(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  color text not null default '#ffcf5a',
  current_idx int not null default 0 check (current_idx >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.club_entries (
  id uuid primary key default gen_random_uuid(),
  series_id text not null references public.club_series(id) on delete cascade,
  member_id uuid not null references public.club_members(id) on delete cascade,
  book_idx int not null check (book_idx >= 0),
  rating int check (rating between 0 and 5),
  liked text,
  disliked text,
  mvp text,
  updated_at timestamptz not null default now(),
  unique (member_id, book_idx)
);

create table if not exists public.club_quotes (
  id uuid primary key default gen_random_uuid(),
  series_id text not null references public.club_series(id) on delete cascade,
  member_id uuid not null references public.club_members(id) on delete cascade,
  book_idx int not null check (book_idx >= 0),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.club_series enable row level security;
alter table public.club_books enable row level security;   -- no anon policy on purpose
alter table public.club_members enable row level security;
alter table public.club_entries enable row level security;
alter table public.club_quotes enable row level security;

drop policy if exists "club_series public read" on public.club_series;
create policy "club_series public read" on public.club_series
  for select to anon, authenticated using (true);

drop policy if exists "club_members public all" on public.club_members;
create policy "club_members public all" on public.club_members
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "club_entries public all" on public.club_entries;
create policy "club_entries public all" on public.club_entries
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "club_quotes public all" on public.club_quotes;
create policy "club_quotes public all" on public.club_quotes
  for all to anon, authenticated using (true) with check (true);

-- Books as the page may see them: level + colours only once revealed.
create or replace function public.club_books_view(p_series text)
returns table (idx int, title text, level text, colors text[], revealed boolean)
language sql stable security definer set search_path = public as $$
  select b.idx, b.title,
         case when b.revealed_at is not null then b.level end,
         case when b.revealed_at is not null then b.colors else '{}'::text[] end,
         b.revealed_at is not null
  from public.club_books b
  where b.series_id = p_series
  order by b.idx;
$$;
revoke all on function public.club_books_view(text) from public;
grant execute on function public.club_books_view(text) to anon, authenticated;

-- Unseal every book that all current members have finished. Sticky.
create or replace function public.club_check_reveals(p_series text)
returns void language sql security definer set search_path = public as $$
  update public.club_books b
     set revealed_at = now()
   where b.series_id = p_series
     and b.revealed_at is null
     and exists (select 1 from public.club_members m where m.series_id = p_series)
     and not exists (
       select 1 from public.club_members m
        where m.series_id = p_series and m.current_idx <= b.idx);
$$;
revoke all on function public.club_check_reveals(text) from public;

create or replace function public.club_members_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.club_check_reveals(coalesce(new.series_id, old.series_id));
  return null;
end $$;

drop trigger if exists club_members_reveal on public.club_members;
create trigger club_members_reveal
  after insert or update of current_idx or delete on public.club_members
  for each row execute function public.club_members_after_change();

-- Realtime for the three tables the page can read directly.
do $$ begin alter publication supabase_realtime add table public.club_members;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.club_entries;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.club_quotes;
exception when duplicate_object then null; end $$;

-- Seed: Cradle. Lindon's level per book (per Matt). Group is through Wintersteel,
-- so books 1-8 start revealed; 9-12 unseal as the group finishes them.
insert into public.club_series (id, name, subtitle)
values ('cradle', 'Cradle', 'Read-Through')
on conflict (id) do nothing;

insert into public.club_books (series_id, idx, title, level, colors, revealed_at) values
  ('cradle', 0,  'Unsouled',    'Unsouled',       '{#b8bcc8}',         now()),
  ('cradle', 1,  'Soulsmith',   'Iron',           '{#8d99ae}',         now()),
  ('cradle', 2,  'Blackflame',  'Jade → Lowgold', '{#3fbf7f,#c99a2e}', now()),
  ('cradle', 3,  'Skysworn',    'Highgold',       '{#e7b84a}',         now()),
  ('cradle', 4,  'Ghostwater',  'Truegold',       '{#ffd96a}',         now()),
  ('cradle', 5,  'Underlord',   'Underlord',      '{#8a6cf0}',         now()),
  ('cradle', 6,  'Uncrowned',   'Underlord',      '{#8a6cf0}',         now()),
  ('cradle', 7,  'Wintersteel', 'Overlord',       '{#4d8df6}',         now()),
  ('cradle', 8,  'Bloodline',   'Overlord',       '{#4d8df6}',         null),
  ('cradle', 9,  'Reaper',      'Archlord',       '{#e0475b}',         null),
  ('cradle', 10, 'Dreadgod',    'Sage / Herald',  '{#7fe3e0}',         null),
  ('cradle', 11, 'Waybound',    'Monarch',        '{#f5f0e1}',         null)
on conflict (series_id, idx) do nothing;
