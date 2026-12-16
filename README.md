# Spendly V3.1

Spendly tracks accounts, income, expenses, transfers, cards, budgets and repayments in Indian rupees. The React interface works with the original Express API and existing MongoDB database. This package includes the original server source, a redesigned client, and tests for charts, calendar totals, comparisons, transaction copying CSV output and statement balances.

## Using the redesign with your existing project

1. Keep the current server running. Keep its private environment configuration and database unchanged.
2. Use the new `client` directory in place of the old frontend. Preserve your previous frontend environment values. The default Vite development proxy sends `/api` to `http://localhost:5000`. For a separate server, use the same `VITE_API_URL` as before, without an extra `/api` suffix.
3. Run these commands from the extracted Spendly directory using Node.js 22 or 24 and npm.

```sh
npm ci --prefix client
npm run dev:client
```

Open [the development app](http://localhost:5173). To check the design without connecting to the API, open the separately supplied HTML preview in a browser. The preview uses fictional data, disables sign-in and saves nothing.

## Building the web app

```sh
npm test --prefix client
npm run build --prefix client
```

Serve the contents of `client/dist` from your current frontend host. Set the API origin before building. Keep the existing SPA fallback, API routing and HTTPS configuration. Use the same browser and origin to retain local preferences, offline changes and device credentials. Let pending changes finish syncing before switching builds. Clearing browser storage can discard unsynced entries.

## If you also need to run the existing server locally

Copy your existing private server configuration into `server/.env` in the extracted project. Confirm the intended MongoDB URI, JWT secret, allowed frontend origin and email settings before starting it. The example files are blank references. No credentials are included.

```sh
npm ci --prefix server
npm run dev:server
```

The server starts the original reminder scheduler. Avoid starting another copy against a live database just to preview the UI. No migration, schema edit, data import or seed is needed. The connected app retains the original save and delete operations.

## Blue and white interface

White cards sit on a pale blue background with navy text and cobalt actions. The optional dark theme uses deep navy. Blue indicates income and warm orange marks expenses on cash flow charts.

## Mobile layout and PDF statements

On phones, the month picker occupies a separate row. Swipe left on a transaction for actions or scroll vertically to read activity. The transfer form stacks the two accounts. Pinch zoom remains available. For monthly PDFs, Spendly uses the running balances and applies later deposits, withdrawals and card payments. It requests the selected month's opening balance for accounts without their own running balance. If that information is unavailable, the statement shows N/A.

## Using V3

- Choose **Customize** on Overview to reorder or hide dashboard sections. Save the layout to keep it for your profile in this browser. Reset and save to restore the default order. Collapse the desktop sidebar with the button beside the logo.
- Open **Monthly insights** to compare cash flow. In the current month, both periods stop at the same day number, capped at the length of the shorter month. Historical comparisons use each entire month. Savings rate uses income minus expenses as a percentage of income and is blank without income. Daily budget uses all recorded expenses for the current month and divides the remaining budget by the days left including today. The daily amount is rounded down to paise and stops at zero. Select all accounts to see the monthly budget.
- Open **Calendar** from the sidebar, Transactions, or the calendar icon beside Recent activity. Swipe the calendar on mobile to move between months. Select a day to review activity or choose **Add for this day**. Darker cells indicate higher spending relative to the selected month and account. Dots indicate any activity. The API determines month boundaries in UTC. Within that month Spendly groups by local day, falling back to the UTC day for transactions that cross month boundaries.
- Use **Export CSV** in Calendar for the selected month and account. In Transactions it exports the displayed results, up to 100 matches. The file includes a local date, UTC timestamp and sync status. Free text that could be interpreted as a spreadsheet formula is prefixed with an apostrophe. Hidden amounts disable CSV export, copying and the insights panel.
- Use **Duplicate** in a transaction menu or swipe left and tap **Copy** on mobile. The copy opens for today as an editable draft. Save to record it or close to cancel. Debt entries, adjustments, unsynced entries and entries with unavailable accounts cannot be copied.
- Press **N** for a new entry, **/** to search, **C** for Calendar, **?** for shortcut help and **Esc** to close a dialog. During offline use, watch the sync banner and pending upload icons. Use the same browser and origin when reconnecting.

## Other features

- An illustrated sign-in, registration and password recovery flow, local fonts, new install icons, light and dark themes and responsive navigation. The saved theme is respected. New sessions default to light.
- Overview shows net worth, income, expenses, daily or cumulative cash flow, spending by category, budget and account filters. Select an account to filter activity. Select it again to clear the filter. The account list shows current balances. Month controls change the period for activity and the closing or projected balance.
- Cash flow counts income and direct or card expenses. Transfers, card repayments and balance corrections stay in the ledger. The spending chart combines smaller categories under Remaining. Details lists every category. Pending repayments stay separate from net worth.
- Transactions opens recent history with keyword, date, account and amount filters. The server returns at most 100 matches. Narrow the filters for older records. On phones, use the search icon to open this page and the avatar for Settings.
- Settings contains privacy and device verification, theme, PDF statements, budget, payday and reminders. Device verification requires a compatible browser and authenticator.

## Verification and boundaries

The UI was checked in Chromium with mock API responses, including sign-in, quick entry, transfers, card payment, filters, budget editing, PDF generation, local offline entry, layout persistence, touch gestures, keyboard navigation, draft cancellation, CSV export and privacy mode. The production build includes the original PWA registration and caches local fonts and artwork. The server, API client, authentication context, offline storage and sync were preserved. No live account, database, email delivery, real biometric device or production deployment was used.

The archive omits private environment files, Git history, installed dependencies, generated builds, developer scratch scripts and the obsolete client backup. Use npm to restore dependencies. The font and icon licenses are in `client/public/licenses`.


## Animated balances and Home Screen access

The overview balance, income and expenses, and account card balances animate for 650 milliseconds. Hidden values remain masked. Reduce Motion displays final amounts immediately. Screen readers receive the final amount without intermediate updates.

Settings contains Home screen shortcuts with install help and copyable links for Expense, Income, Transfer and Accounts. Android Chrome can install the app and supported launchers show the actions when its icon is held. On iPhone and iPad, add Spendly from Safari's Share menu. For separate action icons, create an Apple Shortcut using Open URLs with one of the supplied links, then Add to Home Screen. These links open through the browser, which may require sign-in separately from an installed web app. Sign-in returns to the chosen action. A quick action opens a draft that requires Save.

Use the hosted app over HTTPS for installation. The standalone HTML is a fictional preview and cannot install the app. Installation and launcher behavior depend on the device and browser. These flows were tested with browser automation and simulated install events, without physical iOS or Android device installation.
