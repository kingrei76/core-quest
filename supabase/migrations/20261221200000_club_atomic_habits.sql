-- Second book-club read-through: Atomic Habits at /atomic-habits. Same club_* tables
-- as Cradle, but split into six SECTIONS of one book instead of books in a series.
-- A new group: its members live under series_id 'atomic-habits', separate from Cradle.
--
-- The "level" of each section is the habit-loop step it teaches (shown once the
-- whole group finishes the section). The real sealed content is each member's
-- "habit I'll try", which only appears on Club night, and Club night only shows
-- sections every member has finished (revealed_at set by the existing trigger).

-- New optional survey answer. Cradle's page never writes it.
alter table public.club_entries add column if not exists habit text;

insert into public.club_series (id, name, subtitle)
values ('atomic-habits', 'Atomic Habits', 'Read-Through')
on conflict (id) do nothing;

-- Intro folds into The Fundamentals; the conclusion folds into Advanced Tactics.
insert into public.club_books (series_id, idx, title, level, colors, revealed_at) values
  ('atomic-habits', 0, 'The Fundamentals',   '1% Better', '{#64748b}', null),
  ('atomic-habits', 1, 'Make It Obvious',    'Cue',       '{#2563eb}', null),
  ('atomic-habits', 2, 'Make It Attractive', 'Craving',   '{#db2777}', null),
  ('atomic-habits', 3, 'Make It Easy',       'Response',  '{#16a34a}', null),
  ('atomic-habits', 4, 'Make It Satisfying', 'Reward',    '{#d97706}', null),
  ('atomic-habits', 5, 'Advanced Tactics',   'Mastery',   '{#7c3aed}', null)
on conflict (series_id, idx) do nothing;
