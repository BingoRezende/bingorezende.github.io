# Phase 01: Live Sync — Draw Once, Mirrored Everywhere — Pattern Map

**Mapped:** 2026-12-19
**Files analyzed:** 8 (6 new/modified in `src/`, 1 new script, 1 modified manifest)
**Analogs found:** 6 / 8

Note: this codebase is tiny (6 tracked files in `src/`, ~1,600 lines total). Several new modules have exact in-repo analogs; two (query-param routing, smoke harness) genuinely have no analog and must follow RESEARCH.md patterns instead. All analog paths below were verified git-tracked via `git ls-files`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `src/sync.ts` | service (MQTT pub/sub) | event-driven | `src/jokes.ts` (load/validate/defaults) + RESEARCH Pattern 1/2 | role-match |
| `src/brokers.ts` | config / utility | CRUD (localStorage) | `src/themes.ts:271-280` (`loadThemeId`/`getTheme`) | exact |
| `src/room.ts` | utility (transform) | transform | `src/jokes.ts` (typed module + STORAGE_KEY convention) | role-match |
| `src/ViewerApp.tsx` | component (read-only display) | event-driven | `src/App.tsx` (theme effect + hero + history strip markup) | role-match |
| `src/main.tsx` | route (entry branch) | request-response (one-shot URL read) | none — RESEARCH Pattern 4 | no analog |
| `src/App.tsx` (modified) | component + controller | event-driven (publish on state change) | `src/JokesPage.tsx` (sheet pattern → broker settings sheet) | role-match |
| `src/index.css` (modified) | config (styles) | n/a | existing `/* ---------- section ---------- */` banners in `src/index.css` | exact |
| `scripts/sync-smoke.mjs` | test (headless broker harness) | event-driven | none — RESEARCH probe scripts are the template | no analog |

## Pattern Assignments

### `src/brokers.ts` (config/CRUD)

**Analog:** `src/themes.ts` — the research explicitly says this file "mirrors `src/themes.ts:273-276` loadThemeId() shape exactly."

**Load-with-validation-fallback pattern** (`src/themes.ts:271-280`):
```ts
export const DEFAULT_THEME = "light";

export function loadThemeId(): string {
  const saved = localStorage.getItem("bingo-theme");
  return THEMES.some((t) => t.id === saved) ? saved! : DEFAULT_THEME;
}

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
```

**Copy from RESEARCH.md `## Code Examples → Resolving the broker (D-08)`** — `DEFAULT_BROKERS`, `isValidBrokerUrl()` (wss scheme required, `ws://` rejected when `location.protocol === "https:"`), `loadBroker()`. Pitfall 6: path is load-bearing; the UI-SPEC placeholder copy must be amended to include `/mqtt`.

---

### `src/room.ts` (utility/transform)

**Analog:** `src/jokes.ts` — same module shape: typed export, `const STORAGE_KEY` at `src/jokes.ts:28`, load function that validates shape and never throws.

**Try/catch-load-never-throw pattern** (`src/jokes.ts:30-40`):
```ts
const STORAGE_KEY = "***";

export function loadJokes(): Jokes {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_JOKES);
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as Jokes;
    return structuredClone(DEFAULT_JOKES);
  } catch {
    return structuredClone(DEFAULT_JOKES);
  }
}
```

**Copy from RESEARCH.md `## Code Examples → Normalising the room id`** — `normaliseRoomWord()` (NFD, strip diacritics, `[a-z0-9-]` only) and `makeRoomId()` (`<word>-<6 hex>` from `crypto.getRandomValues`, never `Math.random`). Entropy scheme is Open Question 1 — planner must carry the boss decision.

---

### `src/sync.ts` (service, event-driven pub/sub)

**Analog (validation discipline):** `src/App.tsx:29-41` `loadHistory()` — the codebase's canonical shape+value validation:
```ts
function loadHistory(): number[] {
  try {
    const raw = localStorage.getItem("bingo-history");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is number => typeof n === "number" && n >= 1 && n <= 75)
      .filter((n, i, arr) => arr.indexOf(n) === i);
  } catch {
    return [];
  }
}
```
This is the exact discipline `parseSnapshot()` must follow (RESEARCH Pattern 2 already writes it in this style — type-check AND value-check, return `null`, never throw).

**Copy from RESEARCH.md:**
- Pattern 1 table: client options `clean: true`, `keepalive: 30`, `connectTimeout: 8000`, `reconnectPeriod: 0` (Phase 2 owns reconnect), `protocolVersion: 4`, random per-session `clientId`, publish `qos: 0` / `retain: true`.
- Pattern 2: `Snapshot` type + `parseSnapshot()` + master `seq = Math.max(Date.now(), lastSeqRef.current + 1)` (Pitfall 5: a seq that resets on reload freezes every viewer).
- Architecture diagram: master ALSO subscribes to its own topic — the echo is the only honest LIVE signal in Phase 1.
- Anti-pattern: no `console.log` on MQTT errors (CONVENTIONS forbids logging; the status pill is the diagnostic surface).

---

### `src/ViewerApp.tsx` (component, read-only display)

**Analog:** `src/App.tsx` — same visual language, same theming contract.

**Theme-application effect** (`src/App.tsx:137-167`) — the viewer must reproduce this effect verbatim (D-04: theme chosen locally, written to the same `bingo-theme` key, so both phones can pick themes independently):
```ts
useEffect(() => {
  const t = getTheme(themeId);
  const r = document.documentElement.style;
  r.setProperty("--bg", t.bg);
  // ... all --surface/--text/--accent/--b..--o vars, color-mix for --cell-fg/--border,
  // --shadow/--hero-text-shadow, document.documentElement.dataset.theme,
  // localStorage.setItem("bingo-theme", t.id), meta[theme-color] update
}, [themeId]);
```

**Hero + history-strip markup to reuse** (`src/App.tsx` main section, lines ~283-310): `.history-strip`/`.history-pill history-pill-${letterFor(n)}` and `.hero hero-active`/`hero-letter`/`hero-number`/`data-letter` — the viewer shows the same big letter+number (D-03) and strip, zero controls.

**Hard rules for this file:**
- History lives in component state only — NEVER written to `bingo-history` (Pitfall 4: same origin would clobber the master's persisted game on a shared device).
- Viewer-persisted keys are limited to `bingo-theme`, `bingo-room`, `bingo-broker` (Pitfall 3: viewer must resume from storage when the installed PWA drops `?room=`).
- Imports no publish path (SYNC-03, verified by `grep -rn "publish" src/ViewerApp.tsx`).
- StrictMode double-invokes effects (`src/main.tsx`) — the subscribe-on-mount effect must be genuinely idempotent with full cleanup (RESEARCH Pattern 4 note).

---

### `src/App.tsx` (modified: publish effect, status, QR, settings sheet, bingo)

**Analog for publish effect:** RESEARCH Code Example `### Publishing from the master (SYNC-01)` — publish mirrors state in an effect keyed on `[history]`, per CONVENTIONS (never inside the handler). The file already has this exact shape at `src/App.tsx:127-129`:
```ts
useEffect(() => {
  localStorage.setItem("bingo-history", JSON.stringify(history));
}, [history]);
```
The MQTT publish is a sibling effect, not a mutation inside `draw`/`undo`/`reset`.

**Analog for broker settings sheet:** `src/JokesPage.tsx` — the codebase's existing sheet pattern: `theme-backdrop` + `theme-sheet` + `role="dialog"` + `stopPropagation` on inner click + close button. The D-08 settings sheet (new header icon button alongside Jokes/Theme at `src/App.tsx:260-284`) copies this markup and the `theme-toggle` icon-button pattern.

**Analog for QR:** RESEARCH Code Example `### QR (JOIN-01)` — `QRCodeSVG` from `qrcode.react@4.2.0`, use `marginSize` NOT deprecated `includeMargin`. Viewer URL `<origin>?room=<id>`; broker param only when non-default (Open Question 3). Keep QR short — module size is the elder-scanning-at-a-distance risk.

**Status readout (Pitfall 9):** master LIVE derives from mqtt.js connection state + own-topic echo subscription, never from a successful `publish()` callback.

---

### `src/main.tsx` (modified: route branch)

**No in-repo analog** — router rejected. Copy RESEARCH.md Pattern 4 exactly:
```tsx
const room = new URLSearchParams(window.location.search).get("room");
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{room ? <ViewerApp room={room} /> : <App /></React.StrictMode>
);
```
Note: default-export function components per CONVENTIONS; no `React.FC`, no arrow-default exports.

---

### `src/index.css` (modified)

**Analog:** the file's own `/* ---------- ... ---------- */` section banners. Append new sections only; do not restyle existing rules (D-12: no component library; viewer reuses `.hero`/`.history-pill` as-is).

---

### `scripts/sync-smoke.mjs` (test)

**No analog** — no test infrastructure exists (`tsc -b` is the only gate). Template is the RESEARCH probe scripts (`probe4/5/6` shape): headless `mqtt` client, connect both brokers, publish→subscribe retained replay, seq-regression assertion (seq 5, 3, 5 → state never regresses). Must live outside `src/` so `tsconfig.json` `include: ["src"]` doesn't typecheck it.

## Shared Patterns

### localStorage persistence (all new modules)
**Source:** `src/jokes.ts:28-44` + `src/themes.ts:273-276`
**Apply to:** `brokers.ts`, `room.ts`, `ViewerApp.tsx`
Every load function: try/catch, shape+value validation, silent fallback to default, never throw, never log. Keys follow `bingo-*` convention: `bingo-broker`, `bingo-room`, plus existing `bingo-theme`/`bingo-history`.

### No logging, no console
**Source:** CONVENTIONS (via `.planning/codebase/CONVENTIONS.md`) — MQTT error diagnostics surface only through the status pill (Pitfall 9). No `console.log`/`console.error` anywhere new.

### Validation on every boundary
**Source:** `src/App.tsx:29-41` (`loadHistory`)
**Apply to:** `parseSnapshot()` in `sync.ts` (every inbound payload), `isValidBrokerUrl()` in `brokers.ts`, `normaliseRoomWord()` in `room.ts`.

### Effect-mirrors-state, never handler-mutates
**Source:** `src/App.tsx:127-129`
**Apply to:** master publish effect (`[history]` dep), viewer subscribe effect (mount/unmount, StrictMode-idempotent).

### Theme = CSS custom properties on `documentElement`
**Source:** `src/App.tsx:137-167` + `src/themes.ts`
**Apply to:** `ViewerApp.tsx` verbatim (D-04 local theme choice); no second styling system (D-12).

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `src/main.tsx` route branch | route | request-response | No router existed; one `URLSearchParams` read is the whole feature — use RESEARCH Pattern 4 |
| `scripts/sync-smoke.mjs` | test | event-driven | No test framework exists in the repo; use the RESEARCH probe-script shape + `tsc -b` as the only static gate |

## Open Questions the Planner Must Carry (from RESEARCH.md)

1. **Room-id entropy** — `<word>-<6 hex>` recommended; changes what D-02 promises users to type. Boss decision required.
2. **Viewer count** — D-06 vs SYNC-03 vs D-10 conflict; recommendation is Phase 1 ships NO count (count is not a ROADMAP success criterion). Boss decision required.
3. **QR encodes broker?** — append `&broker=` only when master is on a custom broker (lengthens QR). Needs confirmation.
4. **BINGO field** — D-05 needs BINGO but D-07 locks `{v,seq,current,history}`; recommend extending to `{v,seq,current,history,bingo}` now (only free moment).
5. **Broker credentials** — Phase 1 anonymous-only, say so in sheet hint.
6. **Placeholder copy amendment** — UI-SPEC's `wss://your-broker.example.com:8084` provably fails; must include a path.

## Metadata

**Analog search scope:** `src/` (all 6 tracked files read), `.planning/codebase/`, phase CONTEXT + RESEARCH
**Files scanned:** 6 source files (100% — codebase is tiny)
**Pattern extraction date:** 2026-12-19
**Tracked-source gate:** all analog paths verified via `git ls-files -- src` (6/6 tracked; no mirrors exist)