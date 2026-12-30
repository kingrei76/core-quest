-- Household board: a private money page for the people in one household (/household).
-- All tables start with hh_ and are deliberately isolated from quests and the game.
-- Nothing existing is touched.
--
-- Who can see what
--   hh_members   the allow-list. Rows are added by hand (SQL), never from the app.
--   hh_items     one row per bank login made through Plaid. Holds the encrypted access token.
--                RLS is on with NO policies, so the browser can never read it; only the
--                household-plaid Edge Function (service role) can.
--   everything else: readable and editable by members only.

create table if not exists public.hh_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- security definer so the members policy below can ask "is the caller a member?" without
-- recursing into its own policy. It only ever answers about the caller.
create or replace function public.hh_is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.hh_members where user_id = auth.uid())
$$;
revoke all on function public.hh_is_member() from public, anon;
grant execute on function public.hh_is_member() to authenticated;

create table if not exists public.hh_items (
  id bigserial primary key,
  item_id text not null unique,
  access_token_enc text not null,
  institution_id text,
  institution_name text,
  status text not null default 'active' check (status in ('active', 'needs_reconnect', 'error', 'removed')),
  sync_cursor text,
  last_synced_at timestamptz,
  last_error text,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- institution_name / item_status / last_synced_at are copied here by the Edge Function so the
-- app can show them without any access to hh_items.
create table if not exists public.hh_accounts (
  account_id text primary key,
  item_pk bigint not null references public.hh_items(id) on delete cascade,
  name text not null,
  official_name text,
  mask text,
  type text,
  subtype text,
  current_balance numeric(14,2),
  available_balance numeric(14,2),
  institution_name text,
  item_status text not null default 'active',
  last_synced_at timestamptz,
  owner text,
  created_at timestamptz not null default now()
);

-- amount follows Plaid's sign: positive = money left the account, negative = money came in.
-- category is only what a PERSON picked; the bank's first guess stays in pfc_*.
create table if not exists public.hh_transactions (
  transaction_id text primary key,
  account_id text not null references public.hh_accounts(account_id) on delete cascade,
  posted_date date not null,
  amount numeric(14,2) not null,
  name text,
  merchant_name text,
  pending boolean not null default false,
  pfc_primary text,
  pfc_detailed text,
  category text,
  removed_at timestamptz,
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hh_transactions_date_idx on public.hh_transactions (posted_date desc);

create table if not exists public.hh_category_rules (
  merchant_key text primary key,
  category text not null,
  updated_at timestamptz not null default now()
);

-- Edits to a repeating charge the app spotted (rename, stop, change kind), or one typed in by hand.
create table if not exists public.hh_recurring_overrides (
  key text primary key,
  manual boolean not null default false,
  status text not null default 'active' check (status in ('active', 'stopped')),
  name text,
  kind text check (kind in ('bill', 'subscription', 'income')),
  amount numeric(14,2),
  day int check (day between 1 and 31),
  cadence text check (cadence in ('monthly', 'semimonthly', 'biweekly')),
  days int[],
  anchor date,
  updated_at timestamptz not null default now()
);

create table if not exists public.hh_settings (
  id int primary key default 1 check (id = 1),
  monthly_target numeric(14,2),
  updated_at timestamptz not null default now()
);
insert into public.hh_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.hh_goals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'save' check (kind in ('save', 'payoff')),
  target numeric(14,2) not null check (target > 0),
  current numeric(14,2),
  monthly numeric(14,2),
  target_date date,
  account_id text references public.hh_accounts(account_id) on delete set null,
  created_at timestamptz not null default now()
);

-- ── access rules ─────────────────────────────────────────────────────────────
alter table public.hh_members enable row level security;
alter table public.hh_items enable row level security;
alter table public.hh_accounts enable row level security;
alter table public.hh_transactions enable row level security;
alter table public.hh_category_rules enable row level security;
alter table public.hh_recurring_overrides enable row level security;
alter table public.hh_settings enable row level security;
alter table public.hh_goals enable row level security;

-- Nobody signed out can touch any of it; the bank-login table is closed to the app entirely.
revoke all on public.hh_members, public.hh_items, public.hh_accounts, public.hh_transactions,
  public.hh_category_rules, public.hh_recurring_overrides, public.hh_settings, public.hh_goals from anon;
revoke all on public.hh_items from authenticated;
revoke all on sequence public.hh_items_id_seq from anon, authenticated;

-- Members can see the member list, but the app can never change it.
revoke insert, update, delete on public.hh_members from authenticated;
drop policy if exists "hh_members read" on public.hh_members;
create policy "hh_members read" on public.hh_members for select to authenticated using (public.hh_is_member());

-- Bank data: members read it. The only things a member may change are a purchase's category
-- and an account's "whose is it" label; everything else comes from the bank.
revoke insert, update, delete on public.hh_accounts, public.hh_transactions from authenticated;
grant update (owner) on public.hh_accounts to authenticated;
grant update (category) on public.hh_transactions to authenticated;

drop policy if exists "hh_accounts read" on public.hh_accounts;
create policy "hh_accounts read" on public.hh_accounts for select to authenticated using (public.hh_is_member());
drop policy if exists "hh_accounts label" on public.hh_accounts;
create policy "hh_accounts label" on public.hh_accounts for update to authenticated using (public.hh_is_member()) with check (public.hh_is_member());

drop policy if exists "hh_transactions read" on public.hh_transactions;
create policy "hh_transactions read" on public.hh_transactions for select to authenticated using (public.hh_is_member());
drop policy if exists "hh_transactions categorize" on public.hh_transactions;
create policy "hh_transactions categorize" on public.hh_transactions for update to authenticated using (public.hh_is_member()) with check (public.hh_is_member());

-- The household's own notes (rules, recurring edits, target, goals): members read and write.
drop policy if exists "hh_category_rules members" on public.hh_category_rules;
create policy "hh_category_rules members" on public.hh_category_rules for all to authenticated using (public.hh_is_member()) with check (public.hh_is_member());
drop policy if exists "hh_recurring_overrides members" on public.hh_recurring_overrides;
create policy "hh_recurring_overrides members" on public.hh_recurring_overrides for all to authenticated using (public.hh_is_member()) with check (public.hh_is_member());
drop policy if exists "hh_settings members" on public.hh_settings;
create policy "hh_settings members" on public.hh_settings for all to authenticated using (public.hh_is_member()) with check (public.hh_is_member());
drop policy if exists "hh_goals members" on public.hh_goals;
create policy "hh_goals members" on public.hh_goals for all to authenticated using (public.hh_is_member()) with check (public.hh_is_member());
