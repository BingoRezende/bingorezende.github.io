---
last_mapped_commit: 00e5f7db5492fd0ba0d64d05dd5fe59b1aaffbca
last_mapped_at: 2026-12-17
---
# Coding Conventions

**Analysis Date:** 2026-12-17

## Naming Patterns

**Files:**
- Components: `PascalCase.tsx` — one default-exported component per file (`src/App.tsx`, `src/JokesPage.tsx`)
- Data/logic modules: `camelCase.ts` — named exports only, no component (`src/themes.ts`, `src/jokes.ts`)
- Styles: a single global stylesheet `src/index.css`; there is no CSS-modules or per-component stylesheet convention

**Functions:**
- `camelCase` everywhere (`loadThemeId`, `getTheme`, `jokesFor`, `letterFor`, `allNumbers`, `startHold`)
- Components are declared as `export default function Name() {}`, never `React.FC`, never arrow-default exports

**Variables / constants:**
- Module-level constants are `SCREAMING_SNAKE_CASE` (`LETTERS`, `RANGES`, `THEMES`, `DEFAULT_JOKES`, `STORAGE_KEY`)
- Local consts and state are `camelCase` (`drawn`, `remaining`, `confirmReset`)

**Types:**
- Types are `PascalCase` (`Theme`, `Jokes`, `Props`)
- `type` aliases (not `interface`) — `export type Theme = { ... }` in `src/themes.ts:1`, `export type Jokes = ...` in `src/jokes.ts:1`, `type Props = { ... }` in `src/JokesPage.tsx:4`
- Types are exported alongside the data they describe (`export type Theme`, `export type Jokes`) and imported with the inline `type` modifier: `import { THEMES, getTheme, loadThemeId } from "./themes"` / `import { jokesFor, loadJokes, saveJokes, type Jokes } from "./jokes"` (`src/App.tsx:2-3`)

## Code Style

**Formatting:**
- No Prettier/Biome config exists; formatting is Prettier-default with 2-space indent, double quotes for TS/TSX imports and strings (`"react"`, `"bingo-history"`), semicolons on, ~100 col lines
- Match the existing double-quote style; do not introduce single quotes in TS
- CSS: 2-space indent, one declaration per line, lowercase hex colors (`#f2f3fa`), `var(--token)` for all themeable values (`src/index.css:1-22`)

**Linting:**
- No ESLint/Biome config file exists. The codebase nonetheless assumes `react-hooks` rules: one suppression is present at `src/App.tsx:251` (`// eslint-disable-next-line react-hooks/exhaustive-deps`)
- TypeScript strictness is the only enforced gate — `tsconfig.json` enables `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `isolatedModules`, `noEmit`
- `tsc -b` runs as part of `npm run build`, so type errors are the build gate; there is no lint script

## Import Organization

**Order (as in `src/App.tsx:1-4`):**
1. `react` hooks / vendor packages
2. Local `camelCase` data modules (`./themes`, `./jokes`)
3. Local `PascalCase` component modules (`./JokesPage`)
4. CSS imports (`import "./index.css"` in `src/main.tsx:4`)

**Path Aliases:**
- None. All local imports are relative (`./themes`, `./jokes`, `./JokesPage`) — `tsconfig.json` sets no `paths`/`baseUrl`. Keep it that way; do not add alias config without a plan-phase decision.

## Error Handling

**Patterns:**
- **Never throw.** External/boundary reads (localStorage, JSON.parse) are wrapped in `try { ... } catch { return <safe default> }` with the catch binding omitted (`src/App.tsx:29-41`, `src/jokes.ts:29-40`)
- Every persistence read validates shape before use: `if (!Array.isArray(parsed)) return []`, `if (parsed && typeof parsed === "object")`
- Every persisted read validates *values*, not just shape: `.filter((n): n is number => typeof n === "number" && n >= 1 && n <= 75)` (`src/App.tsx:35`)
- Unknown-id lookups fall back rather than fail: `THEMES.find((t) => t.id === id) ?? THEMES[0]` (`src/themes.ts:277`)
- Missing map entries use `??` with an empty default: `jokes[String(n)] ?? []` (`src/jokes.ts:46`, `src/JokesPage.tsx:104`)
- No error boundaries, no toast-based error surfacing, no logging of failures. Failures are silently defaulted.

## Logging

**Framework:** None. No `console.*` calls anywhere in `src/`.

**Patterns:** Do not add logging. Diagnostics in this app are user-visible state (the joke toast, the `confirmReset` "Tap again to confirm" button label), not logs.

## Comments

**When to Comment:**
- Section banners in CSS: `/* ---------- header ---------- */` (`src/index.css:56,125,197,248,388,504,599,657`) — one banner per UI region, kept in DOM order
- One-line intent comments above non-obvious effects or timing constants: `// Hold-to-draw: press and keep finger/mouse on the card for HOLD_MS.` (`src/App.tsx:184`), `// Keep the newest drawn number visible in the horizontal strip.` (`src/App.tsx:122`)
- Provenance comments for imported data: `src/jokes.ts:3-4` cites the source of the bingo phrases
- No JSDoc/TSDoc anywhere. Do not add it.

## Function Design

**Size:** Small pure helpers at module top (`letterFor`, `allNumbers`, `loadHistory`, `loadThemeId`, `getTheme`, `jokesFor`, `saveJokes`), all under ~15 lines. The one large unit is the `App` component itself (`src/App.tsx:105-424`).

**Parameters:**
- Components take a single destructured `Props` type object (`export default function JokesPage({ jokes, setJokes, onClose }: Props)`)
- Pure helpers take positional primitives (`jokesFor(jokes: Jokes, n: number): string[]`)

**Return Values:**
- Always explicitly annotated on exported pure helpers (`(): string`, `(): number[]`, `(): Jokes`, `(): void`, `(): Theme`)
- Never return `undefined`/`null` from a loader — return the empty/default value (`[]`, `structuredClone(DEFAULT_JOKES)`, `DEFAULT_THEME`)

## State Management

**Rules observed:**
- Local `useState` only — no reducer, context, or store
- Lazy initializers for anything read from storage: `useState<number[]>(loadHistory)`, `useState<string>(loadThemeId)`, `useState<Jokes>(loadJokes)` (`src/App.tsx:106-110`)
- All updates go through the functional updater form when derived from prior state: `setHistory((prev) => ...)`, `setJokes((prev) => ...)` (`src/App.tsx:167`, `src/JokesPage.tsx:30`)
- Derived values are computed inline or via `useMemo`, never stored in state: `const drawn = useMemo(() => new Set(history), [history])` (`src/App.tsx:145`)
- Timers live in `useRef<number | null>(null)` and are cleared on re-arm (`timerRef`, `holdTimerRef`) — `src/App.tsx:111-114`
- State is lifted to `App` and passed down as `value` + `set` props (`jokes`/`setJokes` into `JokesPage`)

## Module Design

**Exports:**
- One default export per component file; named exports for everything else
- Data modules export the type, the constant collection, the default value, and the accessors together (`src/themes.ts`: `Theme`, `THEMES`, `DEFAULT_THEME`, `loadThemeId`, `getTheme`; `src/jokes.ts`: `Jokes`, `DEFAULT_JOKES`, `loadJokes`, `saveJokes`, `jokesFor`)
- No barrel files, no `src/index.ts` — `src/main.tsx` imports `./App` directly

## Styling Conventions

**Theming pattern (`src/App.tsx:126-146`):**
- Themes are data (`Theme` objects in `src/themes.ts`), never CSS files per theme
- A single `useEffect` writes CSS custom properties onto `document.documentElement.style`, plus `dataset.theme` and the `theme-color` meta tag
- Derived tokens are computed with `color-mix(in srgb, ...)` in JS, not in CSS
- Letter colors are applied by positional tuple (`("--b --i --n --g --o").split(" ").forEach(...)`) — keep the 5-letter tuple order B,I,N,G,O when adding a theme

**Class names:**
- Flat, kebab-case, BEM-ish with a parent prefix and a state suffix: `history-pill`, `history-pill-latest`, `cell cell-called`, `theme-option theme-option-active`, `btn btn-ghost`, `btn-danger`
- Modifier state is appended in a template literal alongside the base class: `` className={`hero ${last !== null ? "hero-active" : ""} ${flash ? "hero-flash" : ""}`} `` (`src/App.tsx:266`)
- Never use inline `style` for anything themeable — only for one-off animation timing (`style={{ animationDuration: ... }}`, `style={{ background: c }}`)

## Accessibility Conventions

- Every icon-only button carries both `aria-label` and `title` (`src/App.tsx:229-235`)
- Decorative SVGs are `aria-hidden="true"`; icons are inline components defined above `App` in `src/App.tsx:44-103`
- Live regions for changing content: `aria-live="polite"` on the hero ball, `role="status"` on the joke toast
- Modal sheets use a backdrop `onClick` to dismiss plus `onClick={(e) => e.stopPropagation()}` on the sheet, with `role="dialog"` and `aria-label` (`src/App.tsx:377-386`, `src/JokesPage.tsx:54-60`)
- Non-button interactive regions declare `role="button"`, `tabIndex={0}`, and `onContextMenu={(e) => e.preventDefault()}` (`src/App.tsx:270-279`)

## Persistence Conventions

- Keys are prefixed with the app name: `bingo-history`, `bingo-theme` (`src/App.tsx:33,142`); `jokes.ts` centralizes its key in `const STORAGE_KEY = "***"` and keeps it module-private
- Writes are mirrored from state in a `useEffect` keyed on the value (`src/App.tsx:116-118,132-134`) — never written imperatively inside event handlers
- Reads are validated and defaulted on load, so a corrupt localStorage entry degrades to the default rather than crashing

## Adding New Code — Prescriptive Rules

- New screen/panel: add `src/PascalCase.tsx` with a default export and a local `type Props`; lift state into `App`
- New persisted value: add a `load*`/`save*` pair in a small `camelCase` module, validate on read, mirror the write in a `useEffect`
- New theme: append an object to `THEMES` in `src/themes.ts` with all 5 `letters` in B,I,N,G,O order and a `group` of `"Light" | "Dark"`
- New UI: add a `/* ---------- section ---------- */` banner in `src/index.css` and define every new themeable color as a `--token` in `:root` (`src/index.css:1-22`)
- Never add `any`, never disable `strict`, never add `console.log`

---

*Convention analysis: 2026-12-17*
