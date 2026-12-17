---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# Testing Patterns

**Analysis Date:** 2026-12-17

## Test Framework

**Runner:**
- **None.** No test runner is installed or configured. There is no `vitest`, `jest`, `@testing-library/*`, `jsdom`, `happy-dom`, or `cypress`/`playwright` entry in `package.json`, `pnpm-lock.yaml`, or `node_modules`.

**Assertion Library:**
- Not applicable — no assertions are executed anywhere.

**Config:**
- No `vitest.config.*`, `jest.config.*`, `playwright.config.*`, or `cypress.config.*` exists.

**Run Commands:**
```bash
pnpm build     # tsc -b && vite build — the ONLY automated gate (type checking)
pnpm dev       # vite dev server — manual browser verification
pnpm preview   # vite preview — serve the built PWA for manual verification
```

**Verification currently performed:**
- `tsc -b` type checking via `tsconfig.json` (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`)
- Manual UAT in a browser only; there is no CI pipeline in the repo (no `.github/workflows`)

## Test File Organization

**Location:**
- Not applicable — zero `*.test.*` / `*.spec.*` files exist in the repository

**Naming:**
- Not applicable

**Structure:**
- Not applicable

## Test Structure

**Suite Organization:**
```text
No suites exist. If a test phase adds the first suite, follow the repo's TS
conventions (double quotes, 2-space indent, `type` aliases, default export for
components) and co-locate as `src/<module>.test.ts` / `src/<Component>.test.tsx`
next to the file under test — the repo has no separate `tests/` or `__tests__`
directory convention to match.
```

**Patterns:**
- Not applicable

## Mocking

**Framework:** None

**What to Mock:**
- Not applicable today. When tests are introduced, the boundary objects that actually need faking are:
  - `localStorage` — every loader reads it (`src/themes.ts:271`, `src/jokes.ts:29`, `src/App.tsx:29`)
  - `navigator.vibrate` — feature-detected in `src/App.tsx:180,196`
  - `window.setTimeout` / `window.clearTimeout` — timing for flash, hold-to-draw, confirm-reset, joke toast (`src/App.tsx:112,177,196,203`)
  - `document.documentElement.style` — theme application in `src/App.tsx:126-146`

**What NOT to Mock:**
- The pure modules `src/themes.ts` (data) and the pure parts of `src/jokes.ts` (`jokesFor`) — test them directly
- React's own rendering; use real component renders rather than stubbing hooks

## Fixtures and Factories

**Test Data:**
- None. The de-facto fixture data already in the app is `DEFAULT_JOKES` (`src/jokes.ts:5-27`) and `THEMES` (`src/themes.ts:16-266`) — reuse these instead of inventing new sample data.

**Location:**
- Not applicable

## Coverage

**Requirements:** None enforced. No coverage tool, no threshold, no report script.

**View Coverage:**
```bash
# not available — no coverage tooling configured
```

## Test Types

**Unit Tests:**
- None. Highest-value, zero-dependency targets are the pure functions:
  - `letterFor` (`src/App.tsx:16-22`) — boundary values 15/16, 30/31, 45/46, 60/61
  - `allNumbers` (`src/App.tsx:24-28`) — length 75, order 1..75
  - `loadHistory` (`src/App.tsx:30-41`) — corrupt JSON, non-array, out-of-range, duplicates
  - `loadJokes` / `saveJokes` / `jokesFor` (`src/jokes.ts:29-47`)
  - `loadThemeId` / `getTheme` (`src/themes.ts:270-279`) — unknown id falls back to `THEMES[0]`
  - `addJoke` validation logic (`src/JokesPage.tsx:29-42`) — rejects non-integer, `<1`, `>75`, empty text, duplicates

**Integration Tests:**
- None. The draw flow (`src/App.tsx:166-183`) is the obvious candidate: draw N times → no duplicate, `remaining` decrements, history strip grows, undo removes the last entry, reset requires a second tap.

**E2E Tests:**
- Not used. Manual verification in a browser is the only E2E path today.

## Common Patterns

**Async Testing:**
- Not applicable. Note for future tests: all async work is timer-driven (`setTimeout` for flash `450ms`, hold `HOLD_MS = 600`, confirm-reset `3000ms`, toast `4000ms` at `src/App.tsx:178,185,190,254`) — use fake timers rather than real waits.

**Error Testing:**
- Not applicable. Error handling convention is "swallow and default" — every storage read returns an empty/default value from `catch` (`src/App.tsx:39-41`, `src/jokes.ts:38-40`). Tests for these paths assert the fallback value, never a thrown error.

## Bootstrap Guidance (for the first testing phase)

- The stack is Vite 6 + TypeScript strict + React 18 with `"type": "module"` (`package.json`) — Vitest is the natural fit and shares `vite.config.ts` resolution
- Add `jsdom` for component tests (the app touches `localStorage`, `document.documentElement`, `navigator.vibrate` at module/component level)
- `tsconfig.json` has `"include": ["src"]` and `noEmit: true`; test files placed under `src/` are already type-checked by `tsc -b`
- Add scripts to `package.json` alongside the existing `dev`/`build`/`preview` triple
- Strict-mode double-invocation of effects (`src/main.tsx:7-9` wraps `<App />` in `React.StrictMode`) means effects run twice in dev — write tests that are idempotent to that

---

*Testing analysis: 2026-12-17*
