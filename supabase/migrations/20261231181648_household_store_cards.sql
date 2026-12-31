-- Household board: which card a store's purchases go on, for purchases where the bank leaves the card off.
--
-- Two people carry cards on one credit-union account, and the bank's line names the card on only some
-- purchases. The app guesses the rest from other purchases at the same store (guessStoreCards in
-- src/household/logic/money.js); this column holds what a person set by hand, which beats the guess.
-- Shape: { "<account_id>|<merchant key>": "<last four digits>" }, or "?" for "don't guess for this store".
alter table public.hh_settings add column if not exists store_cards jsonb not null default '{}'::jsonb;
