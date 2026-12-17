---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# External Integrations

**Analysis Date:** 2026-12-17

## APIs & External Services

**None.** The application makes no network calls — no `fetch`, no XHR, no third-party SDKs, no API clients of any kind. It is a fully client-side bingo number caller.

The only external *content* reference is attribution in a source comment (`src/jokes.ts:3-4`): Brazilian bingo number jokes collected from dropsdejogos.uai.com.br and popular tradition — baked in as static data, not fetched at runtime.

## Data Storage

**Databases:**
- None. All persistence is browser `localStorage`:
  - `bingo-history` — called-ball history (`src/App.tsx:31`, `src/App.tsx:128`)
  - `bingo-theme` — selected theme id (`src/App.tsx:166`, `src/themes.ts:274`)
  - `bingo-jokes` — user-customized jokes (`src/jokes.ts` STORAGE_KEY)

**File Storage:**
- None (client-side only)

**Caching:**
- Workbox service worker precaches the built app shell for offline use (`vite.config.ts` VitePWA config; `dist/sw.js`, `dist/manifest.webmanifest`)

## Authentication & Identity

**Auth Provider:**
- None — app is fully anonymous/local

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- None — no logging statements in `src/`

## CI/CD & Deployment

**Hosting:**
- Not configured in-repo. `dist/` is a static bundle deployable to any static host / CDN

**CI Pipeline:**
- None detected (no `.github/`, no CI config files)

## Environment Configuration

**Required env vars:**
- None

**Secrets location:**
- No secrets exist in the project (`.envrc` contains only `use flake`; no `.env` files)

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

## Browser APIs Used

The app integrates with browser-native capabilities instead of external services:
- `navigator.vibrate` — haptic feedback on ball draws (`src/App.tsx:186`, `src/App.tsx:195`), guarded by existence check
- `localStorage` — history, theme, and jokes persistence (`src/App.tsx`, `src/jokes.ts`, `src/themes.ts`)
- PWA installability / offline — `vite-plugin-pwa` (`vite.config.ts`)

---

*Integration audit: 2026-12-17*
