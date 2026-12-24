IMPORTANT — PLANNING / BLUEPRINT STAGE ONLY:
Do NOT write or modify any application source code yet.
Your task right now is to inspect the existing codebase, add the complete staged implementation plan below into our project's Blueprint document (check whether `BLUEPRINT.md`, `BUILD_PLAN.md`, or a similar planning doc exists in the repo and update/append cleanly), and then STOP and ask me any clarifying questions you need answered before we begin Section 1.

We are rebranding the app from "TaxTrack" to "DeductaRoo" (domain: `deductaroo.com.au`), wiring up full PWA/favicon/OpenGraph brand assets, and adding a dual-theme UI architecture (Modern Dark Default vs 80s Fluoro/Synthwave Retro) plus a toggleable, privacy-preserving gamification and milestone system.

---

### COMPLETE ASSET PACK ALREADY PLACED IN `/public/` (from `deductaroo-complete-cursor-pack-v5.zip`)
Verify these exact paths in the repo (reference snippets are also in `docs/HEAD-AND-MANIFEST-SNIPPETS.md`):

1. **Favicons, PWA & Social Metadata (in `/public/`):**
   - `favicon.ico` (multi-size 16/32/48 universal fallback)
   - `favicon.svg` (adaptive light/dark `prefers-color-scheme` SVG)
   - `favicon-light-32x32.png`, `favicon-light-48x48.png` (high-contrast for light browser tabs)
   - `favicon-dark-32x32.png`, `favicon-dark-48x48.png` (bright cyan for dark browser tabs)
   - `apple-touch-icon.png` (180x180 opaque `#0A0F1E` iOS home screen icon)
   - `icon-192.png`, `icon-512.png` (standard PWA icons)
   - `icon-192-maskable.png`, `icon-512-maskable.png` (Android adaptive safe-zone maskable icons)
   - `og-image.png` (1200x630 OpenGraph / social link preview card)
   - `site.webmanifest` (merge with existing PWA manifest if one already exists)

2. **Dual-Theme In-App SVGs (in `/public/assets/default/` and `/public/assets/retro/`):**
   - Manifest: `/public/assets/manifest.json`
   - Modern (`default`): `logo.svg` (stacked Monoline Kangaroo + Checkmark), `logo-horizontal.svg` (desktop navbar lockup), `logo-mark.svg` (compact mobile mark), `mascot.svg`, `car.svg` (unbranded modern dark-graphite/copper crossover)
   - 80s Retro (`retro`): `logo.svg` (Memphis Fluoro), `logo-synthwave.svg` (optional Synthwave Chrome alt), `mascot.svg` (80s shades & pink windbreaker roo), `car.svg` (80s convertible with roo driving)
   - Identical 16 badge filenames inside BOTH `/public/assets/default/badges/` and `/public/assets/retro/badges/`:
     - **6 Core Achievements:** `audit-shielded.svg`, `vault-keeper.svg`, `shoebox-slayer.svg`, `wfh-100-hrs.svg`, `claim-club-1k.svg`, `eofy-ready.svg`
     - **5 Mileage Milestones:** `mileage-500-km.svg`, `mileage-1000-km.svg`, `mileage-2500-km.svg`, `mileage-3000-km.svg`, `mileage-5000-km.svg`
     - **5 WFH & Receipt Milestones:** `wfh-50-hrs.svg`, `wfh-100-aud.svg`, `wfh-250-hrs.svg`, `wfh-500-hrs.svg`, `receipts-10.svg`

Please break the Blueprint update into the following 7 Build Sections, mapping each section to the exact files/components in our current repo:

---

### SECTION 1 — Safe Rebrand (`TaxTrack` → `DeductaRoo`) & Brand / PWA Metadata
- Scan the entire repo for every occurrence of `TaxTrack`, `taxtrack`, `tax-track`, and `Tax Track` (case-insensitive) and classify into:
  1. **Safe to update everywhere:** All UI copy, headers, navigation brand lockups (`logo-horizontal.svg` desktop / `logo-mark.svg` mobile / `logo.svg` splash & login), page `<title>`, OpenGraph/Twitter tags (`og-image.png`), PWA manifest (`site.webmanifest` / `manifest.json` with `any` + `maskable` icons), light/dark browser favicons + `apple-touch-icon.png`, exported PDF/Excel headers, backup ZIP filename prefix (`DeductaRoo-Backup-...`), and email templates/sender names. Keep subtitle "Australian Tax Deduction Log" and "Independent of the ATO" visible.
  2. **Do NOT blindly rename (CRITICAL — zero-knowledge & data safety):** Encryption constants, PBKDF2/HKDF salts, key derivation info strings, cipher headers, DB table names, RLS policies, RPC functions, and existing env vars.
  3. **Backward compatibility:** Preserve silent read-fallback/migration for legacy `localStorage`/`IndexedDB` keys and continue supporting importing older `TaxTrack` encrypted backup ZIP files.

### SECTION 2 — Dual-Theme Engine & Independent Gamification Toggle
- Add two independent persisted user preferences (stored locally + synced safely where applicable), accessible via Settings/Menu and an optional compact header quick-toggle:
  1. `uiTheme`: `'default' | 'retro'` (default: `'default'`)
     - `'default'` keeps the sleek modern dark-slate & cyan fintech UI 100% intact.
     - `'retro'` sets `data-theme="retro"` on `<html>`, activating CSS variables / Tailwind tokens (see `docs/HEAD-AND-MANIFEST-SNIPPETS.md`) for deep midnight slate (`#0a0b1a`), elevated cards (`#111328`), neon borders (`#00f0ff` cyan, `#ff2a85` magenta, `#39ff14` lime), subtle low-opacity retro perspective grid background, and crisp high-contrast white numbers for financial clarity.
  2. `gamificationEnabled`: `boolean` (default: `true`)
     - Works in BOTH themes: `'default'` renders refined modern dark-fintech styling + `/assets/default/...` SVGs; `'retro'` activates full 80s neon styling + `/assets/retro/...` SVGs.
     - When `false`, hide the highway track, mascot celebrations, milestone toasts, streaks, and badge drawer—reverting cleanly to plain progress bars and standard forms.
- Centralize all themed imagery via one helper: `getThemeAsset(theme, relativePath) => /assets/${theme}/${relativePath}` (with clean header logo mapping per theme/breakpoint).
- Honour `prefers-reduced-motion: reduce` globally.

### SECTION 3 — Vehicle Mileage Gamification (Cents-per-km, 5,000 km ATO Cap)
- Hero progress card above the logged trips list displaying:
  - Animated digital odometer readout for total km logged, active FY ATO cents-per-km rate (AUD), and live estimated claim in whole AUD dollars.
  - Interactive `0 km → 5,000 km` highway track featuring the theme-aware `car.svg` (modern dark-graphite/copper crossover in `default`; 80s convertible with kangaroo in `retro`) smoothly positioned by `%` of the 5,000 km cap.
  - Visual checkpoints at `500 km`, `1,000 km`, `2,500 km (Halfway)`, `3,000 km`, and `5,000 km (Max Claimed)`.
- **Turbo Log Presets:** Save frequent trips (label + distance in km) for 1-tap logging with a brief (<1s) non-blocking confirmation flash.
- **5 Mileage Milestones:** `500 KM`, `1,000 KM`, `2,500 KM`, `3,000 KM`, `5,000 KM Maxed` mapped to `badges/mileage-*-km.svg`.

### SECTION 4 — WFH Logging Gamification & Milestones
- Compute and display a **Weekly WFH Logging Streak** (consecutive weeks with at least 1 logged WFH entry — never penalising weekends or non-WFH days).
- Compute 5 progressive **WFH Milestones** combining reasonable hour steps and AUD claim milestones (using the active FY ATO fixed rate per hour):
  - `50 WFH Hrs` (`wfh-50-hrs.svg`)
  - `100 WFH Hrs` (`wfh-100-hrs.svg` — core badge)
  - `$100 WFH` (`wfh-100-aud.svg` — estimated WFH deduction >= $100 AUD)
  - `250 WFH Hrs` (`wfh-250-hrs.svg`)
  - `500 WFH Hrs` (`wfh-500-hrs.svg`)
- Optional subtle monthly WFH progress indicator (hours logged this month vs configurable monthly goal).

### SECTION 5 — Depreciating Assets Vault ("Gear Equipped")
- Top summary strip: Total Gear Value (AUD), Current FY Active Claim (AUD), and Future Deductions Queued (AUD).
- Replace/enhance per-asset depreciation schedules with a **Depreciation Power Bar**: segmented battery-cell blocks for each financial year of effective life (past claimed = solid/dimmed, current FY = highlighted cyan/active, future queued FYs = emerald/lime) with AUD amounts underneath.
- Saving a new depreciating asset triggers a non-blocking <0.8s border sweep and a subtle `GEAR EQUIPPED` status pill.

### SECTION 6 — Receipts, Audit Shielded & Collectible Achievements Drawer (16 Badges)
- Expenses/assets with an attached receipt show a glowing `AUDIT SHIELDED` pill; items missing a receipt show a subtle amber `Unshielded` indicator.
- Display overall **Audit Readiness %** on the dashboard/expenses header.
- **Achievements Drawer / Modal** organized cleanly into **Core Achievements (6)** and **Milestone Pins (10)** — 16 total from `/public/assets/manifest.json`:
  - **Core (6):** `Audit Shielded`, `Vault Keeper` (encrypted backup ZIP downloaded), `Shoebox Slayer` (25+ receipts), `100 WFH Hrs`, `$1K Claim Club` ($1,000+ AUD est. claim), `EOFY Ready` (100% Audit Shielded + backup downloaded).
  - **Mini-Milestones (10):** `500 KM`, `1,000 KM`, `2,500 KM`, `3,000 KM`, `5,000 KM`, `50 WFH Hrs`, `$100 WFH`, `250 WFH Hrs`, `500 WFH Hrs`, `10 Receipts`.
- Locked badges render desaturated with live progress text (e.g. `8 / 25 receipts`, `1,420 / 2,500 km`).
- Newly unlocked milestones trigger a subtle, non-blocking bottom toast (<1s animation, never interrupting rapid entry).

### SECTION 7 — Privacy, Export & Verification Guardrails
- **Exports strictly business:** PDF summaries, Excel workbooks, and backup ZIPs MUST remain clean, monochrome, and accountant-ready regardless of active `uiTheme` or `gamificationEnabled`.
- **Zero-knowledge privacy preserved:** All achievement states, streaks, odometer totals, and unlock flags are computed strictly client-side from decrypted records — never send plaintext totals, trip descriptions, or badge states to the backend.
- **Verification checklist per phase:** `tsc --noEmit`, `npm run build`, light/dark browser favicon check, PWA manifest + maskable icon check in DevTools Application tab, and smoke tests for login/decryption, theme toggle, gamification toggle, and legacy `TaxTrack` backup import.

---

### YOUR NEXT STEP RIGHT NOW
1. Inspect the codebase to identify our exact framework/router (e.g. Next.js App Router vs Pages Router vs Vite), state management, Tailwind/CSS setup, crypto/storage layer, PWA manifest location, and existing Blueprint file.
2. Add the 7 structured Build Sections above into the Blueprint file (do **NOT** edit any application source code yet).
3. Reply with:
   - A concise summary of where you updated the Blueprint and the exact repo files each section will touch.
   - A clear, numbered list of **clarifying questions** for me to answer before we start Section 1 (such as: default theme for new users, exact placement of the Theme + Gamification toggles, whether `retro/logo.svg` Memphis Fluoro or `retro/logo-synthwave.svg` Chrome should be the primary 80s header logo, monthly WFH target preference, and whether milestone unlock timestamps should be stored encrypted or derived purely on the fly).
