---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# Codebase Concerns

**Analysis Date:** 2026-12-17

## Tech Debt

**Duplicated bingo letter-range logic:**
- Issue: The 1–75 B/I/N/G/O mapping is encoded three times — `RANGES` (literal ranges) and `letterFor()` (if-chain) in `src/App.tsx`, plus `letters` tuples in every theme in `src/themes.ts`. Changing the number grid or ranges requires editing all three.
- Files: `src/App.tsx:7-20` (`RANGES`, `letterFor`), `src/themes.ts` (per-theme `letters`)
- Impact: Silent inconsistency if ranges change (e.g., UK 90-ball bingo) — board renders one thing, hero letter another.
- Fix approach: Single source of truth — derive letter from number via one exported helper in a new `src/bingo.ts`; keep `RANGES` derived from it.

**Monolithic App component:**
- Issue: `App` is a 300+ line component mixing state, localStorage persistence, theming (CSS-var side effects), keyboard handling, hold-to-draw timing, and layout.
- Files: `src/App.tsx:108-424`
- Impact: Hard to test, every feature touches the same file; merge conflicts as features grow.
- Fix approach: Extract hooks (`useLocalStorage`, `useThemeVars`, `useHoldToDraw`) and presentational components (`Board`, `HistoryStrip`) under `src/hooks/` and `src/components/`.

**No persistence versioning/migration:**
- Issue: localStorage keys `bingo-history` and `bingo-jokes` are written without a schema version. `loadJokes()` trusts stored JSON shape (`parsed as Jokes`) with no validation.
- Files: `src/App.tsx:29-38` (`loadHistory`), `src/jokes.ts:31-39` (`loadJokes`)
- Impact: Corrupt or old-shape storage propagates into app state; jokes edits from an older default set silently persist when `DEFAULT_JOKES` changes.
- Fix approach: Version the payload (`{v: 1, ...}`), validate/repair on load, migrate or merge defaults.

**Mixed-language UI:**
- Issue: App chrome is English ("BINGO Caller", Undo/Reset, "Hold to draw") while the jokes UI is Portuguese ("Frases de bingo", "Adicionar", "Restaurar lista padrão"). `index.html` is `lang="en"`.
- Files: `src/App.tsx:395`, `src/JokesPage.tsx:55-118`, `index.html:2`
- Impact: Inconsistent UX; screen readers announce mismatched language.
- Fix approach: Pick one UI language per locale or introduce a tiny `src/i18n.ts` string map.

## Known Bugs

**Global keyboard shortcuts fire while typing in inputs:**
- Symptoms: Pressing Space, Enter, or Backspace inside the jokes editor inputs (`Nº`, "Frase do número…", search) draws a number / undoes history instead of (or in addition to) the intended action. `Enter` in the jokes input both adds a joke AND triggers a draw.
- Files: `src/App.tsx:222-233` (window `keydown` listener with no target check)
- Trigger: Open "Edit bingo jokes" dialog, type in any field.
- Workaround: None in code. Fix: ignore events when `document.activeElement` is an `input`/`textarea`/`contenteditable`, or scope the listener.

**Stale-closure risk in joke-toast effect:**
- Symptoms: The toast effect depends only on `[last]` and reads `lastJokes` computed during render; the `eslint-disable` masks this. If two consecutive draws produce the same number state edge cases or jokes are edited while a toast is queued, the toast can show the wrong list.
- Files: `src/App.tsx:244-253`
- Trigger: Edit jokes, then draw the affected number.
- Workaround: Keyed by `toast.key`, mostly cosmetic today. Fix: compute jokes inside the effect or include `lastJokes` in deps with a ref guard.

**Unbounded timer side effects on unmount:**
- Symptoms: `flash` and `holdTimerRef` timeouts are not cleared on unmount (`timerRef` flash timeout at `src/App.tsx:186-188`).
- Files: `src/App.tsx:117, 186-188, 190-205`
- Trigger: Rapid draws then theme/unmount churn (minor with StrictMode double-mount in dev).
- Workaround: None needed for current single-page lifecycle; add cleanup effects when components split.

**localStorage write failures are silent:**
- Symptoms: `localStorage.setItem("bingo-history", ...)` in an effect with no try/catch; quota-exceeded or private-mode browsers throw unhandled.
- Files: `src/App.tsx:126-128`, `src/jokes.ts:41-43`
- Trigger: Full storage quota, Safari private browsing (older versions).
- Workaround: Reads are guarded (`loadHistory`/`loadJokes` try/catch); writes are not.

## Security Considerations

**No sanitization of user-generated joke text:**
- Risk: Low here — joke text is rendered via React text nodes (auto-escaped), no `dangerouslySetInnerHTML`. But `loadJokes` casts arbitrary stored JSON to `Jokes` without validating values are `string[]`.
- Files: `src/jokes.ts:33-37`, `src/JokesPage.tsx:96-100`
- Current mitigation: React escaping; no HTML injection surface.
- Recommendations: Validate parsed jokes shape (`Record<string, string[]>`) on load; reject non-string entries.

**PWA with `registerType: "autoUpdate"` and no CSP:**
- Risk: No Content-Security-Policy meta tag; auto-updating service worker means users get new code without consent/notification.
- Files: `vite.config.ts:8`, `index.html:1-12`
- Current mitigation: Static, self-hosted app with no third-party scripts.
- Recommendations: Add CSP meta; consider a toast prompting reload on SW update (`onSWRegisted`/`registerSW` update events).

## Performance Bottlenecks

**O(n²) draw pick and O(n) board filter per draw:**
- Problem: `draw()` calls `allNumbers().filter((n) => !prev.includes(n))` — builds 75 numbers and does a linear scan per candidate (worst case ~75×75); board render does `history.filter(...)` plus a Map build per letter row per render.
- Files: `src/App.tsx:180-183` (draw), `src/App.tsx:310-315` (board)
- Cause: Array-of-history as source of truth; `includes` inside a filter loop.
- Improvement path: Maintain a `Set<number>` alongside history, or track remaining pool in state; memoize per-letter ordering. Acceptable at 75 numbers, but it degrades every render since `drawn`/`orderIndex` rebuild on each state change.

**Every draw rewrites full localStorage + smooth-scrolls:**
- Problem: `history` effect stringifies the whole array each draw; `scrollTo({behavior:"smooth"})` on every draw can jank on low-end phones.
- Files: `src/App.tsx:126-134`
- Improvement path: Debounce persistence; use `behavior: "auto"` when reduced motion is preferred.

## Fragile Areas

**Joke toast rendering:**
- Files: `src/App.tsx:244-253`, `src/App.tsx:360-365`
- Why fragile: Effect deps intentionally narrowed (`[last]`); toast content reads render-scope `lastJokes`. Any refactor of `last` semantics (e.g., undo-then-redraw same number) breaks it silently.
- Safe modification: Move toast trigger into `draw()` (set state where the number is known) rather than deriving from `last`.
- Test coverage: None (no test infrastructure exists).

**Theme application via imperative CSS vars:**
- Files: `src/App.tsx:135-163`, `src/index.css`
- Why fragile: 12+ CSS custom properties set imperatively; the split `"--b --i --n --g --o"` positional mapping to `t.letters[i]` is order-dependent and easy to desync.
- Safe modification: Keep `themes.ts` as the single source; consider setting a single `data-theme` attribute with CSS-defined palettes instead of JS var injection.

## Scaling Limits

**Number range hardcoded to 75:**
- Current capacity: 75 numbers (classic US/UK 75-ball).
- Limit: 90-ball (UK) and other variants require changes in `letterFor`, `RANGES`, `loadHistory` bounds check, `JokesPage` validation.
- Scaling path: Introduce a `GameConfig` (max number, column widths) in a new `src/bingo.ts`.

## Dependencies at Risk

**`sharp` declared but unused:**
- Risk: `sharp` (native, heavy) is a devDependency with no script referencing it; it exists only in `pnpm.onlyBuiltDependencies`. Likely left over from icon generation.
- Files: `package.json:22`
- Impact: Slower installs, extra supply-chain surface.
- Migration plan: Remove if no icon-generation script materializes, or add the script that uses it.

**No lint/format/test toolchain:**
- Risk: A single `eslint-disable` comment exists (`src/App.tsx:251`) but no ESLint config is installed — the directive is dead and there is no enforcement of hook rules, formatting, or types beyond `tsc` strict mode.
- Files: `package.json` (no eslint/prettier/biome entries), `src/App.tsx:251`
- Impact: Conventions drift; hook-dep bugs go unflagged.
- Migration plan: Add ESLint (typescript-eslint + react-hooks) or Biome; wire a `lint` script and CI.

## Missing Critical Features

**Zero tests:**
- Problem: No test runner, no test files, no CI config anywhere in the repo.
- Files: N/A (absence)
- Blocks: Safe refactors; the `draw`/`letterFor`/`loadHistory`/joke-filter logic is untested pure-ish logic that would be trivial to cover.

**No offline update notification / no error boundary:**
- Problem: PWA auto-updates silently; no React error boundary — a render crash leaves a blank `#root`.
- Files: `vite.config.ts`, `src/main.tsx`

## Test Coverage Gaps

**All game logic untested:**
- What's not tested: `letterFor`, `loadHistory` validation/dedupe, `draw` pool selection, `jokesFor`, `JokesPage` add/remove/dedupe, `loadThemeId` fallback.
- Files: `src/App.tsx`, `src/jokes.ts`, `src/themes.ts`, `src/JokesPage.tsx`
- Risk: Range/joke bugs surface only in manual use during a live bingo game.
- Priority: High for `letterFor`/`loadHistory` (correctness of called numbers), Medium for UI flows.

---

*Concerns audit: 2026-12-17*
