# DeductaRoo blueprint

What is in the app, and what is waiting. This is a working list, not a promise of dates.

## Done

- Local records: income years, working-from-home hours, expenses, receipts, assets, rentals, car kilometres.
- Summary, Excel, and PDF for the selected income year.
- JSON backup from Data and backup.
- Sign-in is required before the summary. Email and password.
- Vault key created in the browser. Password and recovery key wrap it. Supabase stores the wraps, salts, and ciphertext.
- Signing in opens that account's encrypted records on the device. Later changes are encrypted and stored with the account.
- Change password from the menu, under Security. The new password re-wraps the vault. The recovery key stays the same.
- Sign-up confirmation and password reset use Supabase's built-in email. The confirmation link signs the browser in, and the first password entry then makes the vault, after Supabase accepts that password.
- The vault key stays in memory only. A refresh asks for the password again. No device PIN or biometrics.

## Later

- The DeductaRoo rebrand, two looks, and optional achievements. The plan is below. Sections 1 to 6 are on production. The two-look fonts, the 80's Retro look, greyscale exports, and the Section 7 checks are built and wait for release. Sign-in with an existing account still needs Adam to type the password.
- A public marketing site. Phase 9 is built and waits for release: `/` is the marketing home, `/app` is the signed-in app, and there is no pricing page until the domain is owned. Payments later with Stripe.
- A side-by-side comparison of a logbook year and the cents-per-kilometre rules, including the 91 cent rate. Later idea only. Do not build it until Adam asks.
- Stripe payments, once the domain is owned. The app becomes payable. There is still no pricing page until then.
- Admin free access, like StaxQ: Adam can give a person the app free forever, or free for a set number of months, then they need to pay. The simple account list is built. The free-access toggle is later.
- The first sign-in asks for a name, then whether to turn on rentals. Choosing no on rentals leaves it off, and the menu can turn it on later. The menu, under Account, can add or change the name.

## DeductaRoo plan

Status: decisions recorded 24 December 2026. Sections 1 to 6 are on production as 0.9.0. Section 7 and Phase 9 are built and wait for release. Phase 8 stays optional and unbuilt.

Each section is its own branch and pull request, in order, with an entry under Unreleased in `CHANGELOG.md`. Historical changelog entries keep the TaxTrack name.

### How the app is built now

| Area | Where |
| --- | --- |
| Router and head | Next.js 16.4.6 App Router. `app/layout.tsx` and `app/manifest.ts`. Favicons live in `public/`. No service worker. |
| Styles | Tailwind v4. Tokens (`--ink`, `--panel`, `--line`, `--mint`, `--gold`, `--rose`, `--sky`, `--fog`, `--paper`) in `app/globals.css` |
| State | `hooks/useTaxStore.ts`, shapes in `lib/types.ts` |
| Device storage | `lib/storage.ts` (localStorage), `lib/receiptStore.ts` (IndexedDB) |
| Encryption and sync | `lib/crypto/vaultCrypto.ts`, `lib/account.ts`, `lib/syncRecords.ts`, `lib/vaultSession.ts` |
| Display settings | `lib/display.ts`, `hooks/useDisplay.ts`, `components/DisplayApplier.tsx`, and the script in `app/layout.tsx` that runs before first paint |
| Exports | `lib/backup.ts`, `lib/backupZip.ts`, `lib/report.ts`, `lib/reportWorkbook.ts`, `lib/generateTaxTrackReport.tsx`, `components/TaxTrackReportPdf.tsx`, `lib/pdfPrintTheme.ts` |

### Asset pack v5, checked

- All 57 files are in `public/` and `docs/`. Nothing was overwritten.
- Every path in `public/assets/manifest.json` exists. Both looks have the same 16 badge names.
- PNG sizes are right. `apple-touch-icon.png` is opaque. The maskable art sits inside the safe circle.

Things to handle when wiring it in:

- Every SVG is one PNG wrapped in an SVG file, with no vector paths. They blur when enlarged and cannot be recoloured with CSS. One look is about 4 to 5.5 MB compressed, so badges load only when the drawer opens.
- Pack v6 added `logo-horizontal.svg` and `logo-mark.svg` for Retro. Its Default `logo-horizontal.svg` cut off the last letter, its Retro wordmark relied on a font an image cannot load, and its `og-image.png` ran a label off the edge. The copies in `public/` are repaired, so do not copy those three over again.
- `logo-horizontal-light.svg` is ours. It is the Default header logo in dark ink, for the Light theme.
- The grey "Deducta" in the default logos is faint on the Light theme.
- `manifest.json` marks 8 badges as core and 8 as mini. The brief says 6 and 10. This plan follows the brief: `mileage-5000-km` and `wfh-500-hrs` are milestone pins.
- Decided: the share image should say "Accountant-Ready Exports". On 24 December 2026 the file in `public/og-image.png` still said "ATO-Ready Exports", and the footer still showed `deductaroo.com.au`. Section 1 uses the current file until the replacement lands.

### Before Section 1: fix the exports

Decided: fix this in its own small pull request before Section 1.

Reproduced on 24 December 2026. An Actual costs year with a $40 phone claim exported as $5. A Logbook year with a $20 claim exported as $88.

- `components/ReportActions.tsx` and `downloadBackup` in `lib/backup.ts` pass only day logs, expenses, and rentals to the report. The working-from-home method, car method, and logbook are left out. A year on Actual costs or Logbook is therefore reported in the PDF and Excel as fixed rate and cents per km.
- `withReceiptImages` in `lib/receiptStore.ts` drops the same three fields from the records file in the zip. `installReceiptImages` does the same on the way in.

Fix: pass the whole year through, and add checks to `scripts/self-check.ts` for an Actual costs year and a Logbook year in the report, workbook, and zip records. The fix is on `fix/export-year-methods`.

### Decisions

- Everyone, including people already using the app, starts on the Default look with achievements on.
- Look sits under Menu, Display. Achievements sits under Menu, Features. No header button.
- The look stays on the device. The achievements switch syncs, encrypted, with the other settings.
- Retro and Outback Australia stay dark. While either is on, Light and System wait.
- All three looks use `logo-horizontal.svg` in the header, including on a phone, so the DeductaRoo name stays visible. Splash and sign-in use `logo.svg`. On a phone the logo shrinks into the space the header controls leave.
- The mileage track is for one car, because the 5,000 km cap is for each car. A Logbook year shows kilometres and logbook progress, with no 5,000 km track.
- A quick trip saves a trip dated today, with the saved purpose, and offers Undo.
- The monthly working-from-home goal stays off until it is set. A week of only leave or public holidays does not break a streak. Working-from-home badges count hours, including in an Actual costs year.
- Audit readiness counts claimed expenses that normally need a receipt. It leaves out cents-per-km trips, laundry worked out by loads, and bills covered by the fixed rate.
- Assets can hold a receipt in Section 6. Rentals wait.
- Badges are worked out from the records for the selected income year, so one can lock again if records are deleted. Unlock dates are not saved. The backup date is saved, encrypted.
- An unlock reward appears in the middle of the screen, with a short burst, and stays until it is clicked. It never takes focus.
- Existing `TAXTRACK-` recovery keys keep working. New keys start with `DEDUCTAROO-`. The delete phrase becomes "DELETE MY DEDUCTAROO".
- Backup zips stay readable, so an accountant can open them. The FAQ says they are not encrypted.
- A backup import screen is not part of Section 1. It is optional Phase 8.
- The domain stays as it is. Adam does not own `deductaroo.com.au` yet and will say when he does. Section 1 keeps the current Vercel and Supabase addresses, and reads the public site address from `NEXT_PUBLIC_SITE_URL`, so the later switch is a setting change.

### Section 1: rebrand and metadata

**Safe to change**

| What | Files |
| --- | --- |
| Logos | `components/BrandLogo.tsx`, `components/BootSplash.tsx`, `components/InstantBootSplash.tsx`, `components/AuthScreen.tsx` |
| Titles, sharing tags, icons | `app/layout.tsx`, `app/manifest.ts`, and the titles in `app/{changelog,faq,privacy,terms}/page.tsx` |
| Screen copy | `components/{AccountModal,AppShell,AssetManager,AuthScreen,CarManager,ChangelogBell,ChangelogScreen,DeleteAccountModal,ExpenseManager,LegalDocument,MenuDrawer,PrivacyScreen,ReceiptPreview,RentalManager,TermsScreen}.tsx`, `app/(marketing)/faq/page.tsx` |
| Messages and notes | `lib/{account,ato-rules,backup,deleteAccount,storage,summary,syncRecords}.ts` |
| Report headings and file names | `lib/{report,reportWorkbook,backup,backupZip}.ts`, `lib/generateTaxTrackReport.tsx`, `components/TaxTrackReportPdf.tsx` |
| Project files | `README.md`, `BLUEPRINT.md`, `.cursor/rules/match-staxq-ui.mdc`, expected text in `scripts/self-check.ts` |

**Do not rename**

| What | Why |
| --- | --- |
| PBKDF2 and AES-GCM settings, stored salts, wrapped keys in `lib/crypto/vaultCrypto.ts` | Existing accounts could not be opened |
| The `TAXTRACK-` prefix on existing recovery keys | The whole string, prefix included, makes the key |
| `app: "taxtrack"` inside records and backups | An older open copy of the app would reject the account records. Reading also keeps accepting `daybook`. |
| `taxtrack.json` inside older zips | New zips write `deductaroo.json`. Reading still accepts `taxtrack.json`. |
| Tables, row level security, `delete_own_account`, environment variable names | The server depends on them |
| IndexedDB name `taxtrack` | Receipt files live there |

There are no HKDF steps, info strings, or cipher headers in this app.

**Keep reading the old names.** The `taxtrack.v1`, `taxtrack.account`, `taxtrack.pending`, `taxtrack_theme`, `taxtrack_text_scale`, and `taxtrack_changelog_seen` keys stay as they are. Nobody sees them, and leaving them avoids a migration. The `daybook.v1` fallback stays too.

**Leave for later.** Internal names such as `.taxtrack-splash` and `buildTaxTrackPdfBlob` do not affect anyone.

**Wiring notes**

- Next uses `app/icon.png`, `app/apple-icon.png`, and `app/manifest.ts` ahead of the `metadata` object. Remove the two old icons, or the new favicons will not take over.
- Keep one manifest: `app/manifest.ts` with the pack's values. Remove `public/site.webmanifest` so the two cannot drift. Leave out its portrait lock, because the app rotates today.
- Set `metadataBase` from `NEXT_PUBLIC_SITE_URL`, which the relative `og-image.png` path needs. Until Adam owns the domain, that address is `https://taxcalc-pwa.vercel.app`.
- "Australian Tax Deduction Log" is on the splash, sign-in, and title.
- "Independent of the ATO" shows on phones as well as wider screens.
- The PDF needs PNG logos. Take them from the pack's embedded images.
- Backup name: `DeductaRoo-Backup-2026-12-24-0930-2025-26.zip`.

**Outside the repo:** Section 1 leaves Vercel and Supabase on the current addresses. When Adam owns `deductaroo.com.au`, the checklist is the domain in Vercel, then the site URL, redirect URLs, email sender, and templates in Supabase, and `NEXT_PUBLIC_SITE_URL`. Browser storage does not follow a domain change. Records and receipts return at sign-in, but edits that have not synced, and display settings, stay on the old address.

### Section 2: two looks and the achievements switch

- New: `lib/themeAssets.ts` with `getThemeAsset(theme, relativePath)`, plus the header logo.
- `lib/display.ts`, `hooks/useDisplay.ts`, `components/DisplayApplier.tsx`, `app/layout.tsx`: store `uiTheme` (`default`, `retro`, or `outback`) and set `data-theme` before first paint, so the page does not flash. Outback Australia stays dark, like Retro.
- `app/globals.css`: under `html[data-theme="retro"]`, point the app's existing tokens at the pack's retro colours. Components keep their classes, and Default does not change. Add the faint grid. The `main[data-section]` accents need retro values.
- `uiTheme` stays on the device, beside the current theme. `gamificationEnabled` defaults on and syncs as an optional setting in `lib/types.ts`, `lib/backup.ts` (validate, export, restore, merge), and `hooks/useTaxStore.ts`.
- `components/MenuDrawer.tsx`: Look goes under Display, beside the existing Theme (Dark, Light, System). Achievements goes under Features, beside Rental Properties. The phone header is already full.
- Retro and Outback Australia are dark only. While either is on, Light and System wait. Splash and sign-in use `logo.svg`.
- The reduced-motion rule in `app/globals.css` already covers the whole app. Movement driven by JavaScript must check it as well.
- The look fonts are in Section 7. Default and Outback Australia use Plus Jakarta Sans. Retro uses Plus Jakarta Sans for body copy, Oxanium for headings, and Space Mono for figures.

### Section 3: car kilometres

- New: `components/MileageHero.tsx` and `lib/achievements.ts` (shared with Sections 4 and 6).
- `components/CarManager.tsx`: Car is its own section. The method switch, the track, and the trip list sit there. `lib/car.ts` already supplies kilometres, claimable kilometres, and dollars through `summariseCar`. The rate is `year.carCentsPerKm`.
- The 5,000 km cap is for each car, so the track is for one car, with a picker when there are more. A combined track would show the wrong claim.
- In a Logbook year the cap does not apply. Show kilometres and logbook progress, with no 5,000 km track.
- The dollar figure comes from the same function as the summary, so they always agree.
- Quick trips: `tripPresets` (label, kilometres, car, purpose) as an optional list in `lib/types.ts`, `lib/backup.ts`, and `hooks/useTaxStore.ts`. One tap saves a trip dated today through `saveExpense`, with the saved purpose, and offers Undo. It works in both car methods and sits beside "Use a trip again".
- A trip, and a logbook running cost, is added on Car. Add expense starts with Category and does not offer Car. Opening a saved car record from the Car list, or from Summary, opens that same car form.
- With achievements off: a plain progress bar. Quick trips stay, because they are a tool.

### Section 4: working from home

- `components/CalendarView.tsx`: streak and monthly progress. `components/DayLogModal.tsx`: no change to the form.
- `lib/achievements.ts`: a week counts with one or more work-from-home days. The current week never breaks a streak. Weeks run across 1 July, so it reads both years.
- A week of only leave or public holidays is skipped and does not break the streak.
- Hours and dollars come from `calculateClaims` in `lib/calculations.ts`, at `year.wfhCentsPerHour`.
- Working-from-home badges count the hours on the calendar. An Actual costs year still uses those hours, because the bills are a separate claim.
- Monthly goal: optional, off until set.

### Section 5: assets

- `components/AssetManager.tsx`: summary strip, power bar on each asset, and the brief save effect and pill. New: `components/DepreciationBar.tsx`.
- `lib/depreciation.ts`: `depreciationSchedule` already gives every year. Add one function for the totals.
- Total gear value is the purchase price. Active claim uses `assetYearClaim`. Future is the work share of later years.
- A diminishing value asset can run for up to 40 years. Show the first few cells, then "+ N more years".
- A car on the logbook has no known future work share, so its future amount shows as "set by the logbook".
- There is no way to mark an asset sold, so it keeps counting. That is a separate gap.
- Cells carry text and a label, not colour alone.
- With achievements off: the strip and a plain bar stay. The effect and pill go.

### Section 6: receipts and achievements

- `components/ExpenseManager.tsx` for the pills, `components/Dashboard.tsx` for the percentage, `components/AppShell.tsx` and `components/MenuDrawer.tsx` to open the drawer. New: `components/AchievementsDrawer.tsx` and `components/AchievementToast.tsx`.
- Receipt count means expenses with a `receiptId`. The existing `figures.receiptCount` counts every expense, so it cannot be used.
- Audit readiness counts expenses with a claim above $0 that normally need a receipt. It leaves out cents-per-km trips, laundry worked out by loads, running costs inside the fixed rate, and "Not sure yet".
- Assets can hold a receipt in Section 6. Rentals wait. This touches `lib/types.ts`, `lib/backup.ts`, `lib/receiptStore.ts`, `lib/receiptFilename.ts`, `lib/syncRecords.ts`, and `lib/report.ts`. The sync step deletes any stored receipt that no expense refers to, so it must learn about asset receipts first.
- `vault-keeper` and `eofy-ready` need to know a backup was downloaded. Nothing records that today. Add an optional date for each income year, set by `components/BackupModal.tsx`.
- Badge rules live in `lib/achievements.ts` as typed code, using the ids and files in `manifest.json`. The rule text in that file is never run as code.
- Badges are worked out from the records for the selected income year. Unlock dates are not saved.
- Opening the app or changing year does not replay old unlocks. Several unlocks at once make one reward. It appears in the middle of the screen, bursts for about half a second, and stays until it is clicked, without taking focus.
- "Audit Shielded" gets a line saying it means receipts are attached, not protection from an ATO review.

### Section 7: privacy, exports, checks

- `lib/pdfPrintTheme.ts` and the two print logos are greyscale. `lib/reportWorkbook.ts` sets no colours. Neither reads the look or the achievements switch. No badges in any export.
- Backup zips stay readable, so an accountant can open them. The FAQ says they are not encrypted.
- Achievements add no tables, columns, analytics, or requests. Anything saved goes inside the existing encrypted record.
- An older open copy of the app drops settings it does not know, then saves. New fields are optional, and losing one must never affect tax records.
- Dual-theme fonts, done:
  - Default (`default`): Plus Jakarta Sans for all UI copy, headings, and `tabular-nums` figures.
  - Retro (`retro`): Plus Jakarta Sans for body copy and tables, Oxanium for headings and uppercase section eyebrows, and Space Mono with `tabular-nums` for currency totals, odometer kilometres, working-from-home hours, and dates.
  - PDF summaries and Excel workbooks stay on standard print fonts, whichever look is on.
  - Load the fonts with `next/font/google` in `app/layout.tsx`: `Plus_Jakarta_Sans` (`latin`, weights 400, 500, 600, 700, `--font-sans`), `Oxanium` (`latin`, weights 600 and 700, `--font-retro`), and `Space_Mono` (`latin`, weights 400 and 700, `--font-mono`). Put the three font variables on `<html>`, and use `--font-sans` as the body font.
  - In `app/globals.css`, set `--dr-font-body`, `--dr-font-display`, and `--dr-font-figure` to the sans stack. Under `html[data-theme="retro"]`, point display at Oxanium and figures at Space Mono. Add `.dr-heading` and `.dr-figure`, with tabular numbers on figures.

**Checks for every section**

- `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `scripts/self-check.ts`.
- Light and dark browser tabs, the installed manifest, and maskable icons.
- Sign in with an existing account, and unlock with an existing `TAXTRACK-` recovery key. Adam types the passwords.
- Default, Retro, Outback Australia, and achievements on and off, at phone and desktop widths, with reduced motion on.
- Totals on screen, in the PDF, and in Excel match, for each working-from-home and car method.
- An old TaxTrack zip and an old `daybook` file still read. Until Phase 8, that check uses the existing zip reader, because the app has no import screen.

### Phase 8: backup import, optional

Not part of Section 1. Build it only if Adam asks.

- There is no import screen today. `replaceAll`, `mergeIn`, `installReceiptImages`, and `backupFromZipBytes` exist, but no screen calls them.
- The screen would open an old TaxTrack zip or a `daybook` file, keep the working-from-home method, car method, and logbook, and offer merge or replace.
- Files: `components/BackupModal.tsx`, `lib/backup.ts`, `lib/backupZip.ts`, `lib/receiptStore.ts`, `hooks/useTaxStore.ts`.

### Phase 9: marketing site

Built. Same format as the StaxQ marketing site: a public home page, then the app. DeductaRoo colours and copy. Leave out StaxQ-only pieces such as pricing, billing, bullion, free calculators, Trustpilot, and the help assistant.

`/` is the marketing home. `/app` is the signed-in app. Help, terms, privacy, and the changelog sit on the marketing layout. The pictures are live views of the real screens, with sample records, so they change when the app changes.

- Decided: public `/` is the marketing home, and the signed-in app moves to `/app`, the same split StaxQ uses.
- Decided: sign-up only for now, with no pricing page, until the domain is owned. Payments are planned later with Stripe.
- Home page, in this order: short hero, Get started and Sign in, a security strip, real screenshots, a few badges, why cards, then a closing sign-up.
- The marketing site itself uses the modern Default look. It does not switch to Retro or Outback Australia.
- Screenshots are of the real app, with sample records, on a phone and on a desktop. Desktop pictures use the desktop layout, including the section bar. Phone pictures use the phone layout, including the bottom bar. Show the summary, working from home, expenses, car, and assets. The section bar includes Car. The car pictures show the full scenic track, including the top of the scene, planted kilometre signs, the car on the left-hand side of the road, and the quick trips. The Outback track has a sunrise. The sample car sits around 1,200 km. A look switch shows Default, 80's Retro, or Outback Australia, one at a time. The look and Desktop or Phone switches stay in view while those pictures scroll.
- Those screenshots, and the information beside them, must keep up with the live app. When a screen, label, or figure in the app changes, the marketing pictures and the wording change with it.
- Header and footer link to Help, Changelog, Terms, and Privacy. Keep "Australian Tax Deduction Log" and "Independent of the ATO". Say it is not tax advice and does not lodge.
- The live pictures include the changelog bell. The Next.js development mark stays out of those pictures.
- The badges section plays the unlock that appears when a milestone is reached. The badge pictures follow the look chosen for the screens.
- Sign-up keeps the current rule in `components/AuthScreen.tsx`: the Terms and Privacy Policy box must be ticked before Create account works. The marketing Get started button opens that sign-up.
- Files: `app/(marketing)/`, `app/app/page.tsx`, `app/preview/`, `components/marketing/`, `app/layout.tsx`, `components/AuthScreen.tsx`, `components/AppShell.tsx`.

## Supabase

- Project URL `https://xjadidyyolscrlmkyauh.supabase.co`
- Publishable key in `.env.local` on this computer. The secret key stays in Supabase.
- Site URL `https://taxcalc-pwa.vercel.app`
- Redirect URLs include `http://localhost:3001` and `https://taxcalc-pwa.vercel.app`
- Tables `profiles`, `encrypted_records`, `encrypted_receipts`, with row level security.
- The first sign-in asks for a name. It is stored with the sign-in as `full_name`, not in the encrypted records. The menu, under Account, can add or change it. The admin list reads that name.
- Admin page at `/admin`, for `fozzienz@hotmail.com` until Adam changes that email. It lists name, email, sign-up date, and last sign-in. Delete asks the admin to type that account's email, then removes the receipts, encrypted records, profile, and Supabase sign-in. The admin cannot delete their own account from that page. The list and delete need `SUPABASE_SERVICE_ROLE_KEY` on the server. That key stays out of the browser. The signed-in app shows an Admin pill in the header for that account. The menu does not list Admin.
- Delete account uses `public.delete_own_account()`. Run `supabase/delete_own_account.sql` once in the SQL editor. It removes the signed-in user, and the three tables follow.
- A password-reset link must land on one of those addresses. If it does not, add that full address under Authentication → URL Configuration.
