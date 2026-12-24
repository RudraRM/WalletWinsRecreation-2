# Pocket Perks

### International statements and local merchants

Choose the statement country before uploading. US files use USD and month-first dates. Indian and UK files use INR and GBP with day-first dates. ISO dates work across regions. Each wallet uses one currency. Start a fresh guest session to work in another currency. Check dates, amounts, unmatched credits and skipped lines before confirming. Scanned PDFs, unsupported layouts and mixed currencies need a clean export.

In **Rewards → Merchants**, **All categories** includes every imported merchant in the date range, even when net spend or estimated savings are zero. Discounts are estimates. **Compare City** accepts a city, US ZIP, Indian PIN or UK postcode. Choose a category and radius, then select mapped businesses and enter current prices. Distances are straight-line estimates from the search center. Streaming and online shopping show related physical stores or pickup points.

Search needs internet. Location lookups use Zippopotam.us, Postcodes.io, [India Pincode API by Aniket Thapa](https://aniket-thapa.github.io/india-pincode-api/) ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)) and Open-Meteo / GeoNames. Check service terms before commercial deployment. Only location and category filters are sent to Overpass. Listings come from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Coverage varies. Google Maps opens only on request. No statement rows go to the search providers.

### New in 1.2.0

The dashboard has three tabs. **Overview** keeps the category breakdown, **Rewards** brings together the comparison tools, and **Manage** updates your saved data and rates.

- **Current card** lists purchases and refunds by date. Choose a debit or credit card to see its estimated rewards. New debit cards start at 0%. Enter your actual rates during import or edit them in Manage. Statements generally omit posted rewards.
- **Other cards** shows what each purchase earned, the best card in your wallet, and the difference. Each comparison uses the limits available on that date. Switching several purchases could use up the same limit. Compare individual purchases and review optimization tips here.
- **Merchants** estimates savings on net spend by merchant and category. Replace the example 3% with a discount you found. Compare real prices manually or search OpenStreetMap for nearby alternatives. No live offers are implied.

## Download Pocket Perks · 1.2.0 preview

The links below are the earlier 1.2.0 build. Find the international update in the latest successful [desktop build](https://github.com/RudraRM/WalletWinsRecreation-2/actions/workflows/desktop-release.yml).

Sign in to GitHub, choose your computer below, and unzip the download. No terminal or Node.js installation is needed.

| Computer | Download ZIP | How to open |
| --- | --- | --- |
| 🍎 Mac with Apple silicon (M series) | [Download for Apple silicon](https://github.com/RudraRM/WalletWinsRecreation-2/actions/runs/51669858741/artifacts/17801917557) | Open the ARM64 disk image (`.dmg`). |
| 🍎 Mac with Intel | [Download for Intel Mac](https://github.com/RudraRM/WalletWinsRecreation-2/actions/runs/51669858741/artifacts/17802389281) | Open the Intel disk image (`.dmg`). |
| 🪟 Windows x64 | [Download for Windows](https://github.com/RudraRM/WalletWinsRecreation-2/actions/runs/51669858741/artifacts/17801134247) | Double-click the portable `.exe`. |
| 🐧 Linux x64 | [Download for Linux](https://github.com/RudraRM/WalletWinsRecreation-2/actions/runs/51669858741/artifacts/17802520954) | Allow execution in file properties and open the `.AppImage`. Some distributions require FUSE. |

### Run directly from a Mac disk image

**Replacing an older Mac preview?** Eject the old disk first. The ZIP filenames are the same across versions. Extract the new ZIP into a fresh folder so you can identify the right disk image.

1. Check **Apple menu → About This Mac**. Choose Apple silicon for an M-series chip or Intel for an Intel processor.
2. Double-click the extracted **.dmg**. If a window doesn't appear, open the mounted disk under **Locations** in Finder.
3. Double-click **Pocket Perks** inside that window. You can try it without copying it to Applications. Keep the disk mounted while using the app.
4. Quit Pocket Perks before ejecting the disk. For regular use, drag Pocket Perks into **Applications** before ejecting.

The [1.2.0 build](https://github.com/RudraRM/WalletWinsRecreation-2/actions/runs/51669858741) downloads expire on March 24, 2027. For newer builds, open a successful [Pocket Perks Desktop run](https://github.com/RudraRM/WalletWinsRecreation-2/actions/workflows/desktop-release.yml) and select your platform under **Artifacts**, or check [published releases](https://github.com/RudraRM/WalletWinsRecreation-2/releases).

Mac previews use ad hoc signatures to verify bundle integrity. They lack Developer ID signing and Apple notarization. If macOS reports that the app is damaged, do not bypass the warning. Eject the disk and check for a newer verified build. The operating system may block them. Use sample statements for testing. Guest mode works offline and resets on refresh or quit. Account sign-in requires internet. Confirmed account records are stored in a local PGlite database under the app's user data folder, separate from web and other device records. They persist after sign-out and are not encrypted by Pocket Perks.

### Build and distribute

Run `npm ci` at the repository root, then `npm run desktop` to launch or `npm run desktop:package` to create an installer in `desktop/release`. The desktop build uses only the public Supabase URL and publishable key from the environment or local configuration. Without those settings, guest mode still works. Configure the Supabase Site URL to point to a trusted hosted HTTPS login page for confirmation and password reset emails. After using an email link, sign in again in the desktop app.

The desktop workflow runs on this feature branch, pull requests, main, manual dispatch and version tags. Pushing a v-prefixed version tag creates a draft release after successful builds. Review and test the files before publication.

### Features

- 💳 **Your cards, one dashboard** — See spending, estimated rewards, and opportunities across the cards you track.
- 📄 **Flexible statement imports** — Upload digital PDFs, TXT, CSV, OFX, or QFX files.
- 🏦 **Bank export support** — Read common Bank of America, Citi Costco Visa, and Bilt Mastercard CSV formats.
- 🧠 **Local parsing** — Extract transactions and categorize merchants with deterministic rules. No AI service or NVIDIA key required.
- ✏️ **Review and rename** — Correct merchant names, amounts, and categories before saving.
- 🔎 **Duplicate review** — Decide whether matching rows are legitimate repeat purchases or transactions already imported.
- ↩️ **Refunds without the roadblock** — Clear matches are handled automatically. Unmatched refunds import with their reward adjustment marked pending.
- 📊 **Explore your spending** — Switch between Overview, Rewards, and Manage.
- 🎯 **Practical tips** — Get category and merchant suggestions, then mark them useful, irrelevant, or necessary.
- 🧮 **More useful estimates** — Configure base rates, monthly category caps, and annual fees.
- 🗓️ **Pick your period** — Filter transactions by date and export the selected range to CSV.
- 🛠️ **Stay in control** — Edit saved transactions, delete imports, and undo deletions.
- 🔐 **Account or guest access** — Sign in with Supabase or try the same dashboard tools in a temporary guest session.
- 👁️ **Password assistance** — Show or hide your password, request a reset, and resend confirmation emails.
- ✨ **Designed for every screen** — Framer Motion animations, light and dark themes, and layouts for phones, tablets, and desktops.

**Make your next statement easier to understand.** Import it, check the details, and turn your purchases into a clearer reward picture.

## 🚀 From statement to dashboard

1. Choose **Sign In** or **No sign in**.
2. Open **Upload Statement** and choose your file.
3. Review transactions, reward rates, and any extraction warnings.
4. Confirm your review and select **Import and view dashboard**.
5. Explore the tabs, adjust your card settings, and save a CSV when you need one.

### Supported files

| Format | What to expect |
| --- | --- |
| CSV | Quoted fields, comma/tab/semicolon delimiters, and common issuer layouts. Purchase signs are inferred when the export does not identify them. |
| OFX / QFX | Posted transaction records with dates, names, and amounts. |
| Digital PDF | Selectable text read with the bundled PDF.js worker. Up to 25 pages. |
| TXT | Transaction lines with dates, merchant descriptions, and amounts. |

Files can be up to **10 MB**, with up to **5,000 transaction rows** per import. Scanned PDFs and image-only statements are not supported.

Check the purchase total against your statement before saving. Wrapped PDF rows, missing years, and ambiguous debit/credit conventions can require corrections or a CSV export.

### Refunds and duplicate purchases

Refunds match automatically when one earlier purchase on the same card has a matching normalized merchant name and enough remaining value. Otherwise, the refund still reduces spending, while the reward adjustment remains pending. You can match it later in **Manage**.

Matching dates, merchants, and amounts do not always mean a duplicate. Choose **Keep** for a genuine repeat purchase or **Skip** for a row you already imported.

## 🧭 Find your way around

| Page | What you can do |
| --- | --- |
| `/` | Explore Pocket Perks and its interactive example. |
| `/login` | Sign in, create an account, recover a password, or continue as a guest. |
| `/onboard` | Upload, review, and import a statement. |
| `/dashboard` | Explore rewards, spending, tips, and management tools. |
| `/statements` | Review spending by card and category, export data, and manage imports. |

## 🔒 Understand your data

**Account mode** uses Supabase for identity. The Pocket Perks server verifies your session and keeps imports separate by account. The original statement file stays in your browser. Confirmed transactions, card details, rates, and tip feedback are saved to the application's database.

**Guest mode** keeps imports in page memory only. Refreshing, leaving the site, closing the tab or ending the session discards guest data. Switching tabs inside the dashboard is safe.

**Browser privacy** — Refreshing or closing the page also ends account access in that page. Sign in again to retrieve confirmed imports. Pocket Perks disables Supabase session persistence, requests no HTTP caching and clears in-memory queries on page exit. This does not erase server records, exported files, browser history or credentials saved by a password manager.

By default, Pocket Perks creates an embedded PostgreSQL database in `.walletwins-data/`. Supabase Auth does not automatically move that database into Supabase. To use a separate PostgreSQL database, configure `DATABASE_URL`, run `npm run db:push`, and keep the application tables private.

Existing account data is copied on first access into a per-account `wallet_ledgers` record. Earlier imports are grouped by card because the old schema did not record individual import IDs. The original tables remain as a migration backup. Back up your database before deploying data changes.

## 🧮 Know what the estimates mean

- Enter reward rates as cash-equivalent percentages.
- Monthly category caps apply per card and calendar month. Spending above the cap uses the base rate.
- Matched refunds reverse the original reward proportionally and do not reopen cap space.
- Changing a category rate recalculates imported history for that card.
- Date filters change the displayed period without resetting historical cap usage.
- The annual-value view deducts one full annual fee per card from the selected calendar year's imported rewards. Import a full year before assessing annual value.
- Comparisons evaluate individual purchase alternatives against recorded spending. They do not optimize a complete schedule of card usage.
- Shared category caps, points conversions, and sign-up bonuses are not modeled.

Deleted imports remain recoverable through **Undo**. Removing an import from totals is not permanent data erasure.

Pocket Perks provides estimates from your inputs. Actual issuer rules and awarded rewards may differ.

## 🧰 Built with

React · TypeScript · Vite · Tailwind CSS · Framer Motion · Express · Drizzle · PostgreSQL / PGlite · Supabase Auth · PDF.js

Manrope and Instrument Serif are bundled locally with their OFL licenses in `client/public/fonts/`.

---

## 💻 Run Pocket Perks

### Before you start

For a local installation, install [Node.js](https://nodejs.org/en/download) **22.12 or newer** with npm, and [Git](https://git-scm.com/downloads). Use a terminal to check them.

```sh
node --version
npm --version
git --version
```

You can start in **guest mode without Supabase credentials**. Account sign-in requires the configuration below.

### Optional account setup with Supabase

Create or open **`.env.local`** in the project root, beside `package.json`. Enter your project's values.

```dotenv
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

Use a publishable key. Never use a secret or service-role key in these fields.

In Supabase Authentication, enable Email sign-in. For local development, set the Site URL to `http://localhost:5173` and allow `http://localhost:5173/login` as a redirect URL. If you open the app through a different address, use that address and its `/login` path instead.

Email confirmation, password resets, and resend requests depend on your Supabase project's email settings and sending limits. Restart Pocket Perks after changing `.env.local`.

### 🍎 macOS

Open **Terminal**, choose a parent folder for the project, and run the following.

```sh
git clone https://github.com/RudraRM/WalletWinsRecreation-2.git
cd WalletWinsRecreation-2
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**. Keep the terminal running while using the app.

### 🪟 Windows

Open **PowerShell** or the terminal in VS Code. Choose a parent folder and run the following.

```powershell
git clone https://github.com/RudraRM/WalletWinsRecreation-2.git
Set-Location WalletWinsRecreation-2
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**.

If PowerShell blocks `npm.ps1`, use `npm.cmd install` and `npm.cmd run dev`, or run the commands in Command Prompt.

### 🐧 Linux

Open your terminal, choose a parent folder, and run the following.

```sh
git clone https://github.com/RudraRM/WalletWinsRecreation-2.git
cd WalletWinsRecreation-2
npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**.

### ☁️ GitHub Codespaces in your browser

1. Open [this repository](https://github.com/RudraRM/WalletWinsRecreation-2).
2. Choose **Code → Codespaces** and create a codespace.
3. In its terminal, run `node --version`. Ensure the environment has Node.js 22.12 or newer.
4. For account sign-in, configure `.env.local` as described above. Guest mode needs no Supabase setup.
5. Run the following from the repository root.

```sh
npm install
npm run dev
```

6. Open the **Ports** panel. If necessary, add port **5173**.
7. Choose **Open in Browser** for that port. Use the forwarded address that Codespaces provides.

For Supabase account flows, set the project's Site URL to the forwarded app address and allow that address followed by `/login` as a redirect. A newly created codespace may have a different address.

If forwarding cannot reach the app, add `HOST=0.0.0.0` to `.env.local` and restart `npm run dev`.

See GitHub's [port forwarding guide](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace) for help.

### 🖥️ GitHub Codespaces in VS Code desktop

1. Install [Visual Studio Code](https://code.visualstudio.com/) and its **GitHub Codespaces** extension.
2. Sign in to GitHub in VS Code.
3. Open **Remote Explorer**, choose GitHub Codespaces, and connect to this repository's codespace. You can also create one from the repository's Codespaces menu first.
4. In the connected window, open the terminal. Commands there run inside the remote codespace.
5. Configure account access if needed, then run the following.

```sh
npm install
npm run dev
```

6. Use the **Ports** panel to open port **5173** in your browser. Use the address shown there.
7. For Supabase sign-in, allow the actual app address and its `/login` path in your project's URL settings.

This uses the remote development environment while you work in the desktop editor. For a fully local installation, follow the macOS, Windows, or Linux section.

See GitHub's [VS Code desktop guide](https://docs.github.com/en/codespaces/developing-in-a-codespace/using-github-codespaces-in-visual-studio-code) for connection help.

### ✅ Check, build, and stop

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm test` | Run parser and ledger tests. |
| `npm run check` | Check TypeScript. |
| `npm run build` | Build the client and server into `dist/`. |
| `npm start` | Run the production build after building it. |
| `npm run db:push` | Apply the schema when using a separate PostgreSQL database. |

Press **Control + C** in the running terminal to stop the server on any platform.

If port 5173 is busy, set `PORT=5174` in `.env.local`, restart, and open the matching local or forwarded port. Update Supabase redirect settings when the app address changes.

> 💡 Seeing “Pocket Perks listening on port 5173” means the server started. Open the app address even if the terminal does not print a clickable link.
