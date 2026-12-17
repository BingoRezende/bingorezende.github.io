---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# Technology Stack

**Analysis Date:** 2026-12-17

## Languages

**Primary:**
- TypeScript ^5.6.3 — all application source (`src/*.ts`, `src/*.tsx`), strict mode enabled (`tsconfig.json`)
- HTML — single entry shell `index.html`
- CSS — single global stylesheet `src/index.css` (737 lines, plain CSS; no preprocessor, no CSS framework despite `tailwindcss-language-server` being in the flake dev shell)

## Runtime

**Environment:**
- Node.js v24.x (provided via Nix flake dev shell: `flake.nix` — `pkgs.nodejs`, plus `corepack` and `pnpm`)

**Package Manager:**
- pnpm 12.x (via `corepack`)
- Lockfile: `pnpm-lock.yaml` (present)
- `pnpm-workspace.yaml` present (declares `allowBuilds` for esbuild only)

## Frameworks

**Core:**
- React ^18.3.1 with `react-dom` ^18.3.1 — UI rendered from `src/main.tsx` via `ReactDOM.createRoot`, `<React.StrictMode>` wrapping `<App />` (`src/App.tsx`)

**Build/Dev:**
- Vite ^6.0.5 — dev server + bundler (`vite.config.ts`)
- `@vitejs/plugin-react` ^4.3.4 — React Fast Refresh / JSX transform (`jsx: "react-jsx"`)
- `vite-plugin-pwa` ^0.21.1 — PWA manifest + Workbox service worker, `registerType: "autoUpdate"` (`vite.config.ts`)
- TypeScript ^5.6.3 via `tsc -b` (project references style build; `noEmit: true`, emit only via Vite)

**Testing:**
- None — no test framework, runner config, or test files detected

## Key Dependencies

**Critical:**
- `react` / `react-dom` ^18.3.1 — the entire app is two React components (`src/App.tsx` 424 lines, `src/JokesPage.tsx` 130 lines)
- `vite-plugin-pwa` ^0.21.1 — makes the app installable/offline-capable (Workbox precache in `dist/sw.js`, `dist/manifest.webmanifest`)

**Dev-only:**
- `sharp` ^0.35.6 — image pipeline used for PWA icon generation
- `typescript`, `@types/react`, `@types/react-dom`

**Infrastructure:**
- None — no backend, no database client, no HTTP client library

## Configuration

**Environment:**
- No `.env` files; app has no environment-specific configuration
- `.envrc` contains `use flake` (direnv hook into the Nix dev shell)
- `.direnv/` directory present — contains flake-generated env hooks only, no secrets

**Build:**
- `vite.config.ts` — React plugin + VitePWA config (manifest, theme color `#0b0e1a`, standalone display, Workbox glob patterns)
- `tsconfig.json` — strict mode, ES2020 target, bundler module resolution, `allowImportingTsExtensions`, `noUnusedLocals`/`noUnusedParameters`

## Platform Requirements

**Development:**
- Nix with flakes enabled (`flake.nix` provides nodejs, pnpm, prettier, typescript, typescript-language-server)
- direnv recommended (`.envrc`)

**Production:**
- Static hosting only — `vite build` outputs a fully static PWA to `dist/` (hashed assets, `sw.js`, `manifest.webmanifest`). No server required.

---

*Stack analysis: 2026-12-17*
