# WalletWins

WalletWins imports posted credit card purchases from digital PDFs, plain text, CSV and OFX/QFX exports, lets the user review transactions and category reward rates, and compares estimated rewards across tracked cards.

## Development

Use Node.js 22.12 or newer. From the repository root, run

```sh
npm install
# Configure .env.local as described below
npm run dev
```

Open http://localhost:5173. WalletWins creates a persistent embedded PostgreSQL database in `.walletwins-data/`. Set `PORT` to use another port. `npm run check` runs TypeScript checking and `npm run build` creates the production client and server in `dist/`.

## Interface

The responsive React interface uses Framer Motion for the card artwork, page entrances, navigation and category comparison. It honors reduced-motion preferences. The landing illustration and example comparison use fictional amounts. Signed-in views use the imported data. Light and dark themes persist locally.

The redesign includes the original WalletWins feature set through the Where to Optimize branch (73b96a4). The local Manrope and Instrument Serif fonts are distributed with their OFL licenses in client/public/fonts.

## Importing statements

Statement analysis runs entirely in the browser without an API key, AI service or network connection. Sign-in, saving and account views require access to Supabase Auth and the WalletWins server.

Sign in with your account, then open `/onboard` and select a file up to 10 MB with at most 5,000 purchases.

- CSV supports quoted fields, comma, tab or semicolon delimiters, Bank of America summary rows, Citi Costco debit/credit columns and Bilt Mastercard signed amounts. Explicit debit and transaction types take priority. For unlabelled amounts, payment signs, BofA headers or the majority sign determine the purchase direction. Ambiguous exports can misclassify refunds.
- OFX/QFX reads negative posted purchases using NAME or MEMO.
- Digital PDF (25 pages maximum) uses the bundled PDF.js worker. TXT uses the same line parser. Use one purchase per line with a US date, merchant and final dollar amount. For MM/DD dates, include the statement period with year or check the default UTC year. Scans and images are unsupported. Wrapped or multi-column rows may be missed.

Compare the review list with the statement before saving. Correct categories and reward rates, or re-export as CSV if rows are missing. Only confirmed purchases, card details and rates are submitted. Run `npm test` for synthetic parser fixtures.

## Data and deployment

The app no longer creates example cards or transactions on startup. To use a separate PostgreSQL server, set `DATABASE_URL` and run `npm run db:push` before starting the app. Existing records from earlier demo versions are left in place; back up and remove any unwanted sample rows manually.

## Supabase Auth

Copy `.env.example` to `.env.local` in the project root. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (sb_publishable_...). Never supply a secret or service role key. Restart npm run dev.

Enable Email in Supabase Auth. Set the site URL to http://localhost:5173 and allow http://localhost:5173/login for confirmations. Use the matching host for other deployments. Choose Create an account and confirm by email if prompted.

Supabase handles identity. Express verifies bearer tokens with Supabase before accessing the WalletWins database. Embedded PostgreSQL upgrades automatically. For a separate private PostgreSQL database run npm run db:push before starting. Keep application tables outside publicly exposed APIs. Legacy records without owners remain unassigned. Sign-in and server operations require connectivity.

## Application routes

- `/` — Product overview
- `/login` — Sign in or create an account
- `/onboard` — Statement upload, review, and import
- `/dashboard` — Spending and estimated reward comparisons
- `/statements` — Spending breakdown by card and category

The dashboard estimates rewards from category rates the user enters. It does not provide financial advice or guarantee rewards from a card issuer.

## Guest access

Choose No sign in in the header or Continue without signing in on the login page. Guest imports, rates and calculations use sessionStorage in the current tab. Reloading keeps them, while closing the tab normally ends storage. End guest session explicitly clears it. Browser session restoration may restore tab storage. Data never reaches the account API and does not transfer to an account. Storage limits may prevent very large guest imports.

## Import review and data management

Guest sessions and signed-in accounts use shared/ledger.ts for duplicate review, reward calculations, editing, deletion and undo. Every matching occurrence needs an explicit Keep or Skip decision. Separate legitimate purchases on the same day are retained.

Review skipped rows, inferred dates and signs, then compare the purchase total with the source statement before confirming. Credits are shown as negative rows. Refunds are automatically linked only when there is one earlier purchase on the same card with the same normalized merchant name and enough unrefunded value. When no unique match is found, the amount is still imported but its reward adjustment is pending, with a visible dashboard notice. Optional manual matching remains available during review and in Manage. Payments and transfers are excluded. PDF parsing is still heuristic and unsupported rows can require a CSV export.

Manage imports and transactions from the Manage dashboard tab or the Statements page. Deleted imports remain recoverable using Undo. Full deletion is not permanent erasure. Category-rate edits recalculate imported history. Date filters change displayed totals without changing historical monthly cap usage. CSV exports include the selected date range.

Rates are cash-equivalent percentages. A category cap applies per card per calendar month, then the card's base rate applies. Matched refunds reverse the original calculated reward proportionally and do not reopen cap space. Actual issuer terms can differ. Shared category caps, points conversion and sign-up offers are not modeled. The Rewards tab provides a calendar-year value estimate after one full annual fee per card. Card comparisons estimate individual purchase alternatives against actual recorded spending, not an optimized schedule for moving every purchase.

Tip feedback persists per account or guest session. Necessary and irrelevant merchants are hidden from optional-spending tips until feedback is reset using Show hidden tips.

## Password assistance

The login page includes Show/Hide password, Forgot password, resend confirmation, and a new-password form for recovery links. Configure the same /login redirect in Supabase as for confirmation links. Email delivery and provider quotas still require a live Supabase project. CI exercises the interface against a stand-in Auth service.

## Stored data upgrade

On first access, each signed-in account's existing Drizzle cards, categories and transactions are copied into its wallet_ledgers row, under a transaction and account-specific row lock. Original tables remain unchanged for rollback. Earlier imports are grouped by card because the older schema had no individual import IDs. New guest sessions use the same ledger in sessionStorage. This avoids separate guest and server calculation implementations. Back up your existing database before deploying database changes. A separate PostgreSQL deployment must keep application tables private from direct public access.
