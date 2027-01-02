-- Team MLP: buckets, a person and a goal on a purchase, and categories a person can add or rename.
-- Everything here only adds; no existing row or column changes meaning.
-- Applied to the live database Jan 1, 2027 through the Supabase connector.

create table if not exists public.hh_buckets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  budget numeric(14,2),
  created_at timestamptz not null default now()
);
alter table public.hh_buckets enable row level security;
revoke all on public.hh_buckets from anon;
drop policy if exists "hh_buckets members" on public.hh_buckets;
create policy "hh_buckets members" on public.hh_buckets for all to authenticated using (public.hh_is_member()) with check (public.hh_is_member());

-- A purchase can sit in one bucket, count toward one goal, and carry a person's own answer for who spent it.
-- Like `category`, these are only ever written by a person; the bank sync never touches them.
alter table public.hh_transactions add column if not exists bucket_id uuid references public.hh_buckets(id) on delete set null;
alter table public.hh_transactions add column if not exists goal_id uuid references public.hh_goals(id) on delete set null;
alter table public.hh_transactions add column if not exists person text;
grant update (bucket_id, goal_id, person) on public.hh_transactions to authenticated;

-- { added: ['Kids'], renamed: { 'Eating out': 'Restaurants' } }
alter table public.hh_settings add column if not exists categories jsonb not null default '{}'::jsonb;

-- Whose card: the Amex is Matt's and the Chase is Mookie's (Matt, Jan 1 2027).
update public.hh_accounts set owner = 'Matt' where institution_name = 'American Express' and owner is null;
update public.hh_accounts set owner = 'Mookie' where institution_name = 'Chase' and owner is null;
