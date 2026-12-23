## [Unreleased]

## [0.34.0] - 2026-12-23

### Added

- README: installation section documenting requirements (Nextcloud 30+, MySQL/MariaDB or PostgreSQL only — no SQLite), installing from a release tarball or building from source, and sideloading on Docker / Nextcloud AIO into `custom_apps/money` with `occ app:enable` (never `occ app:install`)
- Ledger CSV export: download a book's splits for a date range as a CSV (`GET /books/{id}/ledger.csv?from&to`) from the book view, with one row per split, counterpart accounts, RFC4180 escaping, and amounts formatted exactly to 2 decimal places from the stored DECIMAL values
- Tax categories on accounts: assign a Schedule C (Form 1040) line or excluded/balance-sheet category to an account from the account details header, stored in the existing `extraData` JSON field (no migration)
- Schedule C summary view: per-year book report grouping income and expense accounts by tax category (with a two-digit line-prefix name fallback), cross-footing net profit and always showing an "Excluded from Schedule C" block for owner draws/member capital, estimated tax payments and sales tax payable
- Schedule C summary CSV download: export the per-account yearly summary totals as a CSV with 2-decimal values and RFC4180 escaping
- Signed Amount column in CSV import: the transaction import dialog now accepts a single signed `Amount` column (positive = money in, negative = money out) as an alternative to separate Credit/Debit columns; saved per-account column mappings round-trip the new column choice
- Schedule C summary quarterly periods: select a calendar quarter (`Q1`–`Q4`) or the full year in the tax summary view, computed purely from the existing monthly account stats (no backend change); quarter totals cross-foot to the full-year total
- Estimated tax and sales-tax subtotals in the tax summary: estimated-tax accounts show recorded payments in the period plus the cumulative recorded balance at period end (labeled as recorded payments, not a computation of tax owed), and sales tax payable shows the net change in period and outstanding balance at period end (`collected − remitted to date`); gross collected vs remitted splits are not shown because monthly stats only store net flows
- Tax categories: added Schedule C line 2 returns and allowances, line 10 commissions and fees, line 13 depreciation and section 179 expense deduction, and line 30 expenses for business use of home
- Tax summary congruence warning: when an account type disagrees with its tax category section (for example an income-type account mapped to an expense line), the view shows a warning banner listing the affected accounts; totals math is unchanged
- Ledger CSV export now includes a `tax_category` column per split, resolved from the account's `extraData` (empty when the account has no tax category or the stored value is malformed or unknown)

### Changed

- Money storage: `money_splits.value` and `money_splits.convert_rate` are now stored as exact `DECIMAL(19,4)` / `DECIMAL(19,6)` columns instead of floating point, so server-side SQL sums are exact decimal. The API and frontend JSON shapes are unchanged (still numbers at the boundary; supported `|value| < 10^15`, exact well beyond realistic amounts). Existing values with more than 4 decimal places (e.g. `10/3` expressions or 5+ dp CSV imports) are rounded to 4 decimal places on migration (half away from zero); a transaction that was balanced only via those sub-cent fractions can become genuinely unbalanced by up to 0.0003 and then appear in the Unbalanced view. `convert_rate` is now stored exactly too, but account balances still ignore it (semantics deliberately unchanged). Rollback: the change is cross-version compatible both ways (old code over the DECIMAL schema and new code over the old FLOAT schema both work); pre-upgrade DB backup + code revert remains the real rollback path.
- Frontend typecheck: upgrade from TypeScript 4.9/vue-tsc 0.39 to TypeScript 5.9.3/vue-tsc 3.4.1, switch the project tsconfig to `moduleResolution: "bundler"` (so exports maps of `@nextcloud/vue`, `@nextcloud/dialogs` and `@nextcloud/router` resolve to real types), resolve the pre-existing type errors (86 at baseline), add `vite/client`, `OCA.Dashboard` and untyped `vue-select` / `vue-virtual-scroller` ambient typings, and re-enable the `check` CI job
- Frontend lint: fix the pre-existing ESLint debt (169 problems at baseline; now 0 problems) without rule config disables, add a `*.vue` typing shim for type-aware linting and an ESLint-only `tsconfig.eslint.json` covering the config scripts, type the store proxy handlers, replace prop mutation with emit-based updates, and re-enable the `eslint` CI job

### Fixed

- Money display: values with a half-cent fraction (e.g. `1.005`, `2.675`) now round half away from zero (`1.01`, `2.68`) instead of mis-rounding to `1.00` / `2.67` because of binary floating-point representation
- Transaction import dialog no longer crashes on empty or ragged CSV files
- Phantom unbalanced transactions caused by floating-point residue: detect unbalanced transactions with an absolute epsilon (`1e-6`) instead of exact zero, align the client balance check to the converted split values, and suppress a `-` sign on values that round to zero
- `GET /book/{id}` and `GET /transaction/{id}` on a missing or foreign id return `404` instead of `500`
- Background cleanup job no longer deletes a newly created transaction in the gap before its first split is saved (split-less transactions younger than one hour are kept)
- Settings update validates all values before saving any, so a too-long value no longer leaves earlier settings partially saved
- `build/upload.js` operator-precedence fix (`(res.statusCode ?? 0) >= 400`) so a successful app store upload no longer throws
- CSV exports: neutralize spreadsheet formula injection in ledger and tax summary CSV text fields (fields starting with `=`, `+`, `-`, `@`, tab or CR are prefixed with `'`; the numeric `value` column is exempt so negative amounts are unchanged)
- Tax summary view: uncategorized accounts are split into income and expense subtotals (income rows displayed inverted like the Income section) instead of one mixed-sign total
- Tax summary view: uncategorized balance-sheet (asset/liability) accounts are shown in their own balance-sheet group instead of under Expenses
- Tax summary: sales-tax subtotal sign now matches its `collected − remitted` label under natural balanced recording (collection credits the payable negative, remittance debits it positive, and the summarizer negates for display); excluded-block totals remain raw-signed
- Tax summary CSV: income rows now print positive-inverted like the view, and the export appends Total income, Total expenses and Net profit rows; excluded, balance-sheet and uncategorized rows keep raw signs
- Build: PostCSS nested-CSS warnings resolved via tailwindcss/nesting + postcss-nesting (upstream nested rules now flattened at build time; output −529 bytes).

## [0.33.2] - 2026-11-14

### Fixed

- Dark mode: vue-select dropdown menu in the account select now follows the Nextcloud theme — the menu is teleported to `document.body` (`append-to-body`) and could not inherit the `--vs-*` variables declared on the control, so the library's light defaults applied; all menu-relevant `--vs-*` variables are now re-declared globally on `.vs__dropdown-menu` against Nextcloud variables (the same approach `@nextcloud/vue`'s NcSelect uses), fixing light-on-dark menus in dark themes
- Dark mode: date picker input text color now actually applies (the re-skin selectors carried a foreign scoped-style attribute `data-v-cd1afd2` that never matched), and leftover light-only colors in the vendored datepicker CSS were mapped to Nextcloud variables (`.mx-btn` border/text, `.mx-btn:hover`, scrollbar thumb, disabled input state); removed the dead `.vs__dropdown-menu--floating` rule (no plain vue-select menu carries that class in this app)
- Dark mode: native `<select>` and `<input>` controls in the transaction import dialog now use Nextcloud theme variables (background, text, border, hover/focus) instead of unthemed browser defaults
- Dark mode: file drop zone border/text now use Nextcloud variables instead of fixed gray Tailwind colors
- Dark mode: the `data-theme-dark` attribute is now set on the actual mount container `#content` (the previous `#content-vue` target does not exist), so Tailwind `dark:` utilities work for the default theme combined with an OS-level dark preference

## [0.33.1] - 2026-11-14

### Security

- Ownership guards against cross-user IDOR: creating/updating splits now verifies that the referenced transaction and destination account belong to the requesting user, and account create/update verifies the target book does; foreign ids are rejected with `404` on all mutating endpoints (add/update/delete)
- Account balance queries filter splits by `user_id` in the join, so pre-existing poisoned rows cannot skew other users' balances (defense in depth)
- Require CSRF check on the settings POST endpoint (dropped `#[NoCSRFRequired]`; the frontend already sends the request token via @nextcloud/axios)
- Cap settings values server-side at 64 characters (`400` on longer input)
- Sanitize audit log messages: control characters (incl. newlines, which could forge log lines) are replaced and values are capped at 200 chars
- CSV import: reject files larger than 10 MB client-side with a translated error
- Write the app signing key/certificate with `0600` permissions in `npm run sign`
- Pin `SMillerDev/nextcloud-actions` workflows steps to a full commit SHA instead of `@main`, and add `SECURITY.md` with private reporting instructions
- Bump `csv-parse` to ^7.0.2 and `npm audit fix` the dev toolchain (vite & vitest advisory chains; 32 → 18 audit findings, remaining ones require breaking major bumps or have no fix)
- Test infrastructure only: a scoped `p-queue` override in `package.json` pins p-queue to 9.0.0 under `@nextcloud/vue`; per npm's override scoping this also forces 9.0.0 on the hoisted `@nextcloud/dialogs` and `@nextcloud/files` transitive chains (API-compatible today — they only use `PQueue({concurrency})` and `.add()`). Needed after the `@nextcloud/vue` 9.14.1 float picked up p-queue 9.3.5, whose `setMaxListeners` call crashes the vitest suite; revisit on the next `@nextcloud/*` upgrade (proper fix: vue/dialogs majors compatible with p-queue 10, then delete the override)

### Fixed

- Remove leftover `:use_id` placeholder typo in `TransactionMapper::findAll` (query referenced an unbound parameter name while binding `:user_id`)
- `GET /account/{id}` on a missing account returns `404` instead of an `IndexOutOfBoundsException` (`500`)

## [0.33.0] - 2026-11-14

### Added

- Deprecation radar for the fork: phpstan with Nextcloud's deprecation rules (pinned to the NC 35 OCP stubs via `nextcloud/ocp`, run as `composer run test:static` and in CI), Dependabot weekly grouped updates for npm/composer and monthly for GitHub Actions, and a weekly "compatibility canary" workflow running the integration tests against the latest Nextcloud stable line and any beta/RC, plus an npm-outdated drift report
- Delete transactions end-to-end: per-row delete with 10s undo window in the transaction list (desktop & mobile)
- Per-split delete button with 10s undo window in the transaction sidebar; deleting the last split of a transaction now deletes the transaction as well
- Unbalanced transactions view listing all transactions whose splits don't sum to zero, reachable via the "Unbalanced" book navigation entry

### Fixed

- Changing the value of a transaction without a split on the current account no longer silently drops the change; the missing split is created instead
- Balances stay correct when changing a transaction's date

### Changed

- Nextcloud 35 compatibility: DBAL-4-safe migrations (typed column setters instead of `Doctrine\DBAL\Types\Type` instances) and PHP attributes instead of legacy controller annotations
- Raise Nextcloud max-version to 99 (personal fork, sideloaded — avoid future version gates; min-version stays 30, so the legacy `agpl` licence shorthand remains valid)
- Ship stylesheets from `css/` instead of the `../js/` path-escape hack in `Util::addStyle` call sites
- Refresh @nextcloud libraries: router 3, l10n 3, dialogs 8, axios 2.6 (toast styles are now bundled by dialogs itself)
- CI: run integration tests against stable34 and stable35, build releases on stable35
- CI: pin PR check jobs to Node 24 (lockfile requires npm 11)

## [0.32.0] - 2026-07-18

- Enable app for NC 34
- Update PHP and NC versions in workflows

## [0.31.0] - 2025-11-06

### Changed

- Allow description of transactions/splits to be 1024 characters long
- Trim description before importing transactions
- Enable app for NC 32

## [0.30.0] - 2025-03-31

### Changed

- Enable app for NC 31

## [0.29.1] - 2025-02-01

### Changed

- Update translations

## [0.29.0] - 2024-09-23

### Added

- Allow switching to yearly account values

## [0.28.0] - 2024-07-05

### Fixed

- Mobile layout problems

### Changed

- Use same book list item in app dashboard & dashboard widget

## [0.27.0] - 2024-06-28

### Added

- Reset input when escape key is pressed
- Implement audit logging
- Save collapsed state of book navigation items
- Enable creation of transactions by pressing enter

### Changed

- Improve account filtering

## [0.26.6] - 2024-06-10

### Changed

- Use correct number format in charts

## [0.26.5] - 2024-06-09

### Changed

- Add missing dayjs import

## [0.26.4] - 2024-06-09

### Changed

- Add missing date conversions in split store/service

## [0.26.3] - 2024-06-04

### Changed

- Save transaction date as string to avoid time zone issues

## [0.26.2] - 2024-05-31

### Changed

- Fix transaction list not updating (again)

## [0.26.1] - 2024-05-25

### Changed

- Fix transaction list not updating

## [0.26.0] - 2024-05-24

### Changed

- Fix wrong link to book in dashboard widget
- Allow creating a new transaction without a destination account

## [0.25.1] - 2024-02-20

### Added

- Migration tests for adding books table

## [0.25.0] - 2024-02-12

### Added

- Group accounts into books

## [0.24.0] - 2024-01-02

### Added

- Respect locale number settings when entering in a currency input
- Add transaction sidebar
- Add mobile view of transactions

### Changed

- Edit splits in transaction sidebar

### Changed

- Enable NC 28

## [0.23.1] - 2023-11-03

### Changed

- Fix typing & wrong account api calls

## [0.23.0] - 2023-11-02

### Added

- Allow sorting/filtering of accounts in list

## [0.22.1] - 2023-10-17

### Changed

- Fix balance calculation for account query & extract query builder generation

## [0.22.0] - 2023-10-12

### Added

- Save transaction import settings to account

## [0.21.2] - 2023-10-06

### Changed

- Add container around each chart to fix dashboard widget

## [0.21.1] - 2023-10-05

### Changed

- Downgrade vue-chartjs to a version supporting vue 2.7 & fix changed chart props

## [0.21.0] - 2023-10-05

### Added

- Automatic selection of matching columns of imported CSV file

### Changed

- Convert stores and services to classes
- Improve bar chart design/layout

## [0.20.0] - 2023-07-29

### Changed

- Enable app for NC 27

## [0.19.0] - 2023-06-05

### Added

- Show charts for account type page

### Changed

- Use date picker for date inputs
- Move accounts from navigation into separate list

## [0.18.0] - 2023-04-20

### Changed

- Improved account selection component

## [0.17.0] - 2023-04-12

### Added

- Added dashboard widget

### Changed

- Improved design/layout of line charts

## [0.16.0] - 2023-04-10

### Added

- Added dashboard with equity & assets/liabilities charts

## [0.15.3] - 2023-03-26

### Changed

- Fix undefined 'process.env.NODE_ENV' variable during build

## [0.15.2] - 2023-03-01

### Changed

- Fix showing monthly account (type) balances

## [0.15.1] - 2023-02-23

### Changed

- Fix updating of account (type) balances

## [0.15.0] - 2023-02-04

### Changed

- Use BlinkDB for storing transactions/splits

## [0.14.2] - 2023-01-31

### Changed

- Fixed naming of migrations

## [0.14.1] - 2023-01-31

### Changed

- Fixed problem with deletion of accounts due to missing database properties

## [0.14.0] - 2023-01-30

### Added

- Allow usage of percentage in mathematical expressions

## [0.13.0] - 2023-01-01

## Changed

- Improved performance of transaction list
- Fixed wrong chart values of income/liabilities account summary
- Limit chart height for small screens

## [0.12.0] - 2022-12-20

### Added

- Show chart in account header

## [0.11.3] - 2022-12-07

### Changed

- Fixed more wrong index checks in split/transaction store

## [0.11.2] - 2022-12-06

### Changed

- Fixed problem with duplicates in split/transaction store

## [0.11.1] - 2022-12-01

### Changed

- Fixed navigation bar appearance in NC 25

## [0.11.0] - 2022-11-30

### Added

- Implement deleting accounts

## [0.10.0] - 2022-11-30

### Added

- Enable renaming of accounts in navigation item

### Changed

- Convert to Vue version 2.7

## [0.9.0] - 2022-11-11

### Added

- Added personal settings section for number format
- Add option for showing inverted income/liabilities account balances

### Changed

- Invert values of income/liabilities accounts to prevent confusion
- Fix dark mode in NC 25

## [0.8.2] - 2022-10-28

### Changed

- Cast account properties in controller instead of client
- Fix opening of account type list item menus

## [0.8.1] - 2022-10-27

### Changed

- Ensure account balances returned from the backend are numbers

## [0.8.0] - 2022-10-26

### Changed

- Show monthly values for income/expense accounts
- Use EXTRACT function instead of YEAR/MONTH in queries for compatibility with PostgreSQL

## [0.7.0] - 2022-10-17

### Changed

- Use user's locale for date formatting
- Improve layout/design of transaction import dialog
- Split value column into credit/debit columns in transaction import dialog

## [0.6.0] - 2022-10-12

### Added

- Group transactions by month

### Changed

- Improved transaction list scrolling

## [0.5.0] - 2022-10-05

### Added

- Added transaction import dialog

### Changed

- Layout/design improvements of transaction list items
- Show account type list items expanded by default

## [0.4.2] - 2022-09-20

### Changed

- Do not round balances in API controllers (may potentially fix problem with PostgreSQL)
- Group currency digits and make it configurable in component

## [0.4.1] - 2022-09-18

### Changed

- Use query builder instead of deprecated direct sql statements in account controller
- Fix error in math expression input when entering leading '-'

## [0.4.0] - 2022-09-06

### Added

- Currency inputs can now accept simple math expressions

### Changed

- Limit account view width for better readability

## [0.3.1] - 2022-08-31

### Changed

- Fixed using correct translation if available
- Moved translations into separate files

## [0.3.0] - 2022-08-30

### Added

- Add I18N
- Add loading icon to transaction/split items

### Changed

- Design improvements
- Fix transaction list scrolling

## [0.2.0] - 2022-08-26

### Changed

- Complete UI overhaul using Vue.js
- Use query builder instead of deprecated direct sql statements

## [0.1.13] - 2017-01-25

Initial release
