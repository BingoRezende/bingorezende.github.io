---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
<!-- refreshed: 2026-12-17 -->
# Architecture

**Analysis Date:** 2026-12-17

## System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│                    Browser / PWA Shell                     │
│  `index.html`  ·  Service worker via `vite-plugin-pwa`     │
├─────────────────────────────────────────────────────────────┤
│  React 18 UI layer (single-page, no router)                │
│  `src/App.tsx`            `src/JokesPage.tsx`              │
├─────────────────────────────────────────────────────────────┤
│                    Domain / Data modules                    │
│  `src/themes.ts`  (theme registry + localStorage)           │
│  `src/jokes.ts`   (joke registry + localStorage)            │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  Persistence: localStorage (bingo-history, bingo-jokes,      │
│  bingo-theme)  +  CSS custom properties on <html>            │
└─────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Bootstrap | Mounts React root under StrictMode, imports global CSS | `src/main.tsx` |
| App | Owns all app state: draw history, theme, jokes, toast; renders header, hero (hold-to-draw), controls, board, overlays | `src/App.tsx` |
| JokesPage | Modal sheet for adding/removing/filtering Brazilian bingo jokes ("frases") | `src/JokesPage.tsx` |
| themes | Theme type, registry of 18 themes (Light/Dark groups), localStorage load/save helpers | `src/themes.ts` |
| jokes | `Jokes` type, `DEFAULT_JOKES` registry, localStorage load/save, per-number lookup | `src/jokes.ts` |
| Global styles | All styling as plain CSS driven by CSS custom properties; no CSS framework | `src/index.css` |
| PWA config | Manifest + Workbox precaching via Vite plugin | `vite.config.ts` |
| Dev shell | Nix flake devShell (nodejs, pnpm, prettier, typescript LS) | `flake.nix` |

## Pattern Overview

**Overall:** Single-file-state React SPA with flat module layout and CSS-variable theming.

**Key Characteristics:**
- No router, no state library, no backend — everything client-side, offline-first PWA.
- State lives in `App.tsx` hooks (`useState`/`useMemo`/`useRef`); child components are prop-driven and stateless except for local form state in `JokesPage.tsx`.
- Theming = a registry of color tokens (`src/themes.ts`) written into CSS custom properties on `document.documentElement` (`src/App.tsx` theme effect); `src/index.css` consumes only the variables.
- Persistence is three localStorage keys: `bingo-history`, `bingo-jokes`, `bingo-theme`.
- TypeScript strict mode (`tsconfig.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`).

## Layers

**Entry / Shell:**
- Purpose: HTML document, React mount, PWA registration
- Location: `index.html`, `src/main.tsx`, `vite.config.ts`
- Depends on: `src/App.tsx`, `src/index.css`
- Used by: browser

**UI Components:**
- Purpose: rendering and interaction
- Location: `src/App.tsx`, `src/JokesPage.tsx`
- Contains: inline SVG icon components, modal sheets, board grid
- Depends on: domain modules (`themes.ts`, `jokes.ts`), React
- Used by: `src/main.tsx`

**Domain / Data:**
- Purpose: typed data + persistence helpers
- Location: `src/themes.ts`, `src/jokes.ts`
- Contains: `Theme`/`Jokes` types, default registries, `load*`/`save*`/`get*`/lookup functions
- Depends on: `localStorage`
- Used by: UI components

**Styling:**
- Purpose: all visual design via CSS custom properties (`--bg`, `--surface`, `--accent`, `--b --i --n --g --o`, etc.)
- Location: `src/index.css`
- Depends on: variables set at runtime by the theme effect in `src/App.tsx`
- Used by: everything

## Data Flow

### Primary flow: drawing a number

1. Trigger — hold hero card 600ms (`startHold`), or Space/Enter keydown (`src/App.tsx`)
2. `draw()` appends a random undrawn number 1–75 to `history` state; flash animation + vibration fire (`src/App.tsx`)
3. `useEffect([history])` writes `bingo-history` to localStorage and auto-scrolls the history strip
4. `last` drives the hero display; `jokesFor(jokes, last)` produces a toast of matching frases; board cells re-render via `drawn` Set memo

### Theme switching

1. User picks theme in modal (`src/App.tsx` theme sheet) → `setThemeId`
2. `useEffect([themeId])` resolves `getTheme(themeId)` (`src/themes.ts`), sets ~15 CSS custom properties on `document.documentElement`, updates `color-scheme`, `data-theme`, `meta[name="theme-color"]`, and `bingo-theme` in localStorage
3. `src/index.css` styles pick up new variables with transitions

### Joke editing

1. Joke button opens `JokesPage` (`src/JokesPage.tsx`) as prop-driven modal
2. `addJoke`/`removeJoke` mutate via `setJokes` in `App.tsx`; `useEffect([jokes])` persists to `bingo-jokes`
3. Toast effect reads `jokesFor(jokes, last)` on each new `last`

**State Management:**
- All mutable app state is React state in `App.tsx`; `drawn` (Set) and board orderings derived with `useMemo`/per-render computation.
- localStorage is the durable store; loaded lazily via `useState` initializers (`loadHistory`, `loadThemeId`, `loadJokes`).

## Key Abstractions

**Theme (type + registry):**
- Purpose: complete color palette for one look; tuple `letters: [B,I,N,G,O]`
- Examples: `src/themes.ts` (18 themes, grouped Light/Dark)
- Pattern: static array of typed records + lookup helpers `getTheme(id)`, `loadThemeId()`

**Jokes (type + registry):**
- Purpose: map of number-string → array of phrases
- Examples: `src/jokes.ts` (`DEFAULT_JOKES`, `jokesFor`)
- Pattern: `Record<string, string[]>` with defaults + localStorage override

**Hold-to-draw gesture:**
- Purpose: mobile-friendly draw trigger with visual hold bar
- Location: `src/App.tsx` (`HOLD_MS`, `startHold`/`cancelHold`, pointer events)
- Pattern: `useRef` timer + pointer handlers, mirrored by keyboard shortcuts

## Entry Points

**Web entry:**
- Location: `index.html` → `src/main.tsx`
- Triggers: browser load
- Responsibilities: create React root, StrictMode, global CSS import

**PWA entry:**
- Location: `vite.config.ts` (`VitePWA`, `registerType: "autoUpdate"`)
- Triggers: production build + service worker activation
- Responsibilities: manifest injection, Workbox precaching of js/css/html/svg/png

**Build entry:**
- Location: `package.json` scripts (`dev`, `build` = `tsc -b && vite build`, `preview`)
- Environment: Nix flake devShell (`flake.nix`) + direnv (`.envrc`, `.direnv/`)

## Architectural Constraints

- **Threading:** single-threaded browser event loop; timers via `window.setTimeout` held in `useRef`.
- **Global state:** CSS custom properties on `document.documentElement` are mutated imperatively; `src/index.css` depends on them existing.
- **Circular imports:** none (dependency graph is strictly acyclic: main → App → {themes, jokes, JokesPage}; JokesPage → jokes).
- **Offline-first:** no network calls anywhere; all data localStorage; PWA caches everything.
- **Strict TS:** new code must satisfy `strict`, `noUnusedLocals`, `noUnusedParameters`.

## Anti-Patterns

### Duplicating letter-range logic

**What happens:** ranges are defined twice — `RANGES` record and `letterFor()` function in `src/App.tsx`.
**Why it's wrong:** adding a new column/range would require editing both and they can drift.
**Do this instead:** keep both in `src/App.tsx` in sync, or derive `RANGES` from `letterFor` if the board layout changes.

### Ephemeral `eslint-disable` comment

**What happens:** the toast effect in `src/App.tsx` depends only on `[last]` while reading `lastJokes`/`lastLetter` from render scope.
**Why it's wrong:** stale-closure risk if dependency shape changes; no ESLint config exists in the repo to enforce hooks rules anyway.
**Do this instead:** if this code grows, move joke-toast logic into a `useEffect` keyed on `last` that recomputes jokes internally.

## Error Handling

**Strategy:** defensive parsing with silent fallback to defaults.

**Patterns:**
- localStorage reads wrapped in `try/catch` returning defaults (`loadHistory` in `src/App.tsx`, `loadJokes` in `src/jokes.ts`)
- Input validation on joke add: integer 1–75, non-empty text, dedupe (`addJoke` in `src/JokesPage.tsx`)
- Unknown theme id falls back to first theme (`getTheme` in `src/themes.ts`)

## Cross-Cutting Concerns

**Logging:** none — no console logging in source.
**Validation:** inline in event handlers (joke number range, drawn pool exhaustion guard in `draw`).
**Authentication:** none — fully local app.
**Accessibility:** aria labels on icon buttons, `aria-live="polite"` hero, `role="dialog"` sheets, keyboard draw/undo shortcuts (`src/App.tsx`).

---

*Architecture analysis: 2026-12-17*
