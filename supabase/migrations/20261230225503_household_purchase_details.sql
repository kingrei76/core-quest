-- Household board: keep the bank's own full wording for each purchase, and say whose card is whose.
--
-- original_description is the raw line from the bank ("CC ************1234: Credit Card purch ...").
-- Plaid tidies `name` down to the store, which loses which physical card was used; the raw line keeps it.
-- card_owners maps a card's last four digits to a person's name, e.g. {"1234": "Matt"}.
alter table public.hh_transactions add column if not exists original_description text;
alter table public.hh_transactions add column if not exists account_owner text;
alter table public.hh_settings add column if not exists card_owners jsonb not null default '{}'::jsonb;
