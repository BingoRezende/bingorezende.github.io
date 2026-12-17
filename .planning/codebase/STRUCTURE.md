---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# Codebase Structure

**Analysis Date:** 2026-12-17

## Directory Layout

```
bingo/
├── src/                # All application source (flat — no subdirectories)
│   ├── main.tsx         # React bootstrap / entry
│   ├── App.tsx          # Root component: state, draw logic, board, overlays
│   ├── JokesPage.tsx    # Joke editor modal
│   ├── themes.ts        # Theme type, 18-theme registry, persistence
│   ├── jokes.ts         # Jokes type, DEFAULT_JOKES, persistence
│   └── index.css        # All styles via CSS custom properties
├── public/              # Static assets served at root
│   ├── favicon.svg
│   ├── pwa-192.png      # PWA icon
│   └── pwa-512.png      # PWA icon (also used as maskable)
├── dist/                # Build output (gitignored)
├── index.html            # Vite HTML entry
├── vite.config.ts        # Vite + @vitejs/plugin-react + VitePWA
├── tsconfig.json         # Strict TS config, ES2020, bundler resolution
├── package.json          # Scripts: dev / build (tsc -b && vite build) / preview
├── pnpm-workspace.yaml   # pnpm allowBuilds (esbuild)
├── pnpm-lock.yaml        # Lockfile
├── flake.nix             # Nix devShell: nodejs, corepack, pnpm, prettier, tsc LS
├── flake.lock
├── .envrc                # direnv (activates flake)
└── .gitignore            # node_modules, dist, tsbuildinfo, .direnv
```

## Directory Purposes

**`src/`:**
- Purpose: every line of application code — kept deliberately flat
- Contains: React components (`.tsx`), domain/persistence modules (`.ts`), one global stylesheet
- Key files: `App.tsx` (424 lines, all app state), `themes.ts`, `jokes.ts`

**`public/`:**
- Purpose: files copied verbatim into `dist/` root; PWA icons must live here because `vite.config.ts` manifest references `pwa-192.png` / `pwa-512.png` by path
- Generated: No
- Committed: Yes

**`dist/`:**
- Purpose: Vite build output including service worker
- Generated: Yes (`pnpm build`)
- Committed: No (gitignored)

## Key File Locations

**Entry Points:**
- `index.html`: HTML shell, loads `/src/main.tsx`
- `src/main.tsx`: ReactDOM root + StrictMode + CSS import
- `src/App.tsx`: root component and all application state

**Configuration:**
- `vite.config.ts`: React plugin + PWA manifest + Workbox precache globs
- `tsconfig.json`: strict mode, `noEmit` (Vite/esbuild does transpile), jsx `react-jsx`
- `flake.nix` / `.envrc`: Nix dev environment
- `package.json`: scripts and dependency versions

**Core Logic:**
- `src/App.tsx`: draw/undo/reset, hold-to-draw gesture, keyboard shortcuts, theme application effect, joke toast, board rendering
- `src/themes.ts`: `THEMES` array, `getTheme`, `loadThemeId`, `DEFAULT_THEME`
- `src/jokes.ts`: `DEFAULT_JOKES`, `loadJokes`, `saveJokes`, `jokesFor`

**Styling:**
- `src/index.css`: single global stylesheet; all colors flow through CSS variables (`--bg`, `--surface`, `--text`, `--accent`, `--b --i --n --g --o`)

## Naming Conventions

**Files:**
- React components: PascalCase (`App.tsx`, `JokesPage.tsx`)
- Domain/data modules: camelCase (`themes.ts`, `jokes.ts`); entry uses lowercase (`main.tsx`)
- CSS classes: kebab-case (`history-pill-latest`, `theme-sheet-title`)

**Code:**
- Types exported PascalCase (`Theme`, `Jokes`); constants UPPER_SNAKE or PascalCase arrays (`THEMES`, `DEFAULT_JOKES`, `LETTERS`, `RANGES`)
- localStorage keys: `bingo-` prefix (`bingo-history`, `bingo-jokes`, `bingo-theme`)
- CSS variable names: kebab-case custom properties on `:root`

**Directories:**
- lowercase singular (`src`, `public`, `dist`)

## Where to Add New Code

**New feature (UI behavior):**
- State + wiring: `src/App.tsx` (existing pattern: useState hook + persistence effect)
- Presentation-only subcomponent: new PascalCase file in `src/` following `JokesPage.tsx` (default export, props type defined inline as `type Props`)

**New domain module (e.g., new persisted registry):**
- New camelCase file in `src/` following `jokes.ts` pattern: export type, `DEFAULT_*` constant, `load*()`/`save*()` helpers using a `bingo-`-prefixed localStorage key

**New theme:**
- Append to `THEMES` in `src/themes.ts` with `group: "Light" | "Dark"` — no other file changes needed

**New styles:**
- `src/index.css` only; introduce new colors as CSS variables so themes can drive them (variables set in the theme effect in `src/App.tsx`)

**New static asset / PWA icon:**
- `public/`; reference from root path (`/name.png`)

## Special Directories

**`dist/`:**
- Purpose: production build output
- Generated: Yes
- Committed: No

**`.jj/`, `.git/`:**
- Purpose: version control (Jujutsu workspace present alongside git metadata)
- Committed: N/A

**`.direnv/`:**
- Purpose: direnv cache for the flake environment
- Committed: No (gitignored)

---

*Structure analysis: 2026-12-17*
