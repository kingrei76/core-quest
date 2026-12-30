# Household board: implementation notes

**Status:** Built, not done. The four tabs work on made-up sample data and are live as a demo. The real-data half (database tables and the bank connection) is written but not switched on.

**Try the demo:** open `core-quest.vercel.app/household?sample=1` in your phone's browser.

## What this is

A private money board for Matt and Mookie, saved to each phone as its own app with its own web address. Four tabs: Overview, Recurring, Categorize, Long view and goals. Built inside the Core Quest project so it reuses Core Quest's database, sign-in and hosting.

## Finish line

1. On a phone-sized screen, all four tabs open and match the mockups. *Passed on my side (screenshots of the running app). The live demo address answers, but I have not looked at it on a real phone.*
2. The Overview numbers add up from the purchase list underneath. *Passed: 16 automated checks on the sample month.*
3. Sorting a purchase removes it from "To sort", updates the totals, and remembers the store. *Passed: automated check, and clicked through in the running app (3 to sort became 2, Groceries went from $400 to $612).*
4. Only the people listed get in; anyone else is refused. *Built, not checked. The rules are written into the database change, which has not been applied yet.*
5. A real bank connects through Plaid at its own web address, saved to a phone. *Not checked. Needs the Plaid keys, the database change applied, and the second site.*

## Decisions

- **Built in Core Quest** (Matt, Dec 29). Code lives in `src/household/`. Its data sits in Core Quest's database in tables that start with `hh_`.
- **Its own web address** comes from a second small site built from the same code that shows only Household. Needs Matt's OK to create.
- **Plaid:** reuse the existing Plaid account (Matt, Dec 29). Matt adds the keys himself; they are never pasted into chat or code.
- **First pass is minimal:** no budget per category, no Matt / Mookie / Shared split, no search, no alerts, no computer layout.
- **How "heading for" is worked out:** spent so far, plus bills still to come, plus everyday spending per day so far times the days left. Recurring bills are kept out of the daily pace so a mortgage on the 1st does not inflate it.
- **How a repeating charge is spotted:** same store, about once a month, around the same day. Two months is enough when the amount barely moves; three months also catches bills that vary, like power.
- **Categories:** what a person picked wins, then a remembered store, then the bank's own first guess. Stores that sell everything (Amazon, Costco) and Venmo-style payments are never guessed; they go to "To sort".

## Deviations from the mockups

- **Sign-in is email and password, not Google.** Core Quest already signs in this way and it is known to work for home-screen apps on iPhone, where Google sign-in tends to bounce out to the browser. Conservative choice; can be revisited.
- **Sample month uses Dec 17 as "today"** and slightly different numbers from the pictures, because the numbers are now worked out from a purchase list instead of typed in.

## Left out for now

- Background refresh. The board refreshes from the bank when opened or when Refresh is tapped.
- Paying or moving money. Everything is read-only.

## What exists now

- Screens and maths: `src/household/` (tests in `src/household/logic/money.test.js`).
- Database change, not applied: `supabase/migrations/20261230065731_household_board.sql`.
- Bank connection, not deployed: `supabase/functions/household-plaid/index.ts`. Read-only; the bank login's token is stored encrypted and the app itself can never read it.

## Waiting on Matt

- OK to apply the database change to Core Quest's live database and switch on the bank function. It only adds new tables; nothing existing changes.
- OK to create the second site for the separate web address.
- Plaid keys added to the database's secret storage (Matt does this; one command).
- Mookie's email for her sign-in.
