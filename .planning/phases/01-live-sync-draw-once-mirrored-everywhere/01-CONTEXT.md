# Phase 1: Live Sync — Draw Once, Mirrored Everywhere - Context

**Gathered:** 2026-12-17
**Status:** Ready for planning

<domain>
## Phase Boundary

One master phone (the existing caller app) publishes game state; viewer phones opened via QR mirror the current number and history live. Viewers are read-only displays for people at the table (elders, hard-of-hearing, far from or in noise). Phase 1 delivers: QR join, live mirroring of current number + history, master-side viewer count and sync status, and a master "bingo" button that shows BINGO on viewers. Resilience (reconnect UX polish, broker failover, real-device verification) is Phase 2 — Phase 1 must not pretend to be finished at that level.

</domain>

<decisions>
## Implementation Decisions

### Room identity
- **D-01:** Room id is a random Portuguese (pt-BR) word, stable per master phone — same word every game night, so the same QR keeps working. — **Reversibility:** reversible — room id is only a topic suffix; changing the scheme later breaks in-flight sessions, nothing persisted beyond localStorage.
- **D-02:** Join is QR-only as the primary path, but the random word is also shown as small text on the master so a phone with a bad camera can type it. No account, no server. — **Reversibility:** reversible

### Viewer screen
- **D-03:** Viewer shows a big letter + number (same readability priority as the master hero card) plus the history strip. No controls at all. — **Reversibility:** reversible
- **D-04:** Viewer theme is chosen locally on each viewer phone and stored per device; it is NOT synced from the master. Each elder picks their own contrast. — **Reversibility:** reversible
- **D-05:** BINGO display: when the master presses the bingo button (someone at the table shouted), viewers show BINGO; it is cleared by the master's next draw (or reset), not by a toggle on the viewer. — **Reversibility:** reversible

### Master awareness
- **D-06:** Master shows connected viewer count and sync status. Viewer presence is derived from the broker (retained/LWT or a presence topic), not from a server of ours. — **Reversibility:** reversible
- **D-07:** Master keeps using its existing localStorage history as the source of truth; every draw/undo/reset publishes a full-state snapshot `{v, seq, current, history}`. Viewers apply only if `seq` is newer. — **Reversibility:** one-way — the seq-guarded full-snapshot contract is what every viewer depends on; changing it later requires a coordinated viewer update.

### Broker configuration (boss, 2026-12-18, mid-planning)
- **D-08:** MQTT brokers are NOT hardcoded. HiveMQ and EMQX are the two *defaults*; the user must be able to point at any broker server. The configuration surface is a **master-only settings sheet** (a new header icon button alongside the existing Jokes and Theme controls), persisted per master device. Viewers have no broker control — they follow whatever the master's QR encodes. — **Reversibility:** reversible — the sheet writes a `bingo-broker` localStorage key; removing it later leaves the default path untouched.
- **D-09:** A viewer pointed at a different broker than the master is **silently allowed**. The room simply has no viewers. No error state is designed in Phase 1. — **Reversibility:** reversible

### UI-SPEC decisions (boss, 2026-12-18)
- **D-10:** Connected viewer count is labelled an **estimate**, not a fact. The broker-derived count can be wrong in both directions (a phone that left cleanly still counts; a dropped phone is undercounted). Copy says so. No presence-protocol work is pulled forward from Phase 2. — **Reversibility:** reversible
- **D-11:** Jokes/frases (`src/jokes.ts`) stay **out of the viewer** for Phase 1. The viewer is a pure read-only display. — **Reversibility:** reversible
- **D-12:** No component library is introduced. Phase 01 extends the existing hand-authored 18-theme CSS-custom-property system rather than adding Tailwind/shadcn. Status is conveyed by shape + text, never hue alone. — **Reversibility:** reversible
- **D-13:** The UI-consideration probe's 48 state cells are resolved by accepting the researcher's own `## UI Considerations` resolutions (9 explicit, 4 backstop); the remaining cells become explicit planner assumptions rather than individually-reviewed rows. — **Reversibility:** reversible

### Claude's discretion
- mqtt.js client options (clean session, QoS, reconnect backoff), topic naming under `bingo/<room>/`, presence mechanism details, bundle-size handling for the viewer build, and how the viewer route is detected (query param) are implementation details — planner/researcher decide.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project context
- `.planning/PROJECT.md` — core value, constraints ($0, one-off personal use, accessibility first)
- `.planning/REQUIREMENTS.md` — SYNC-01..03, JOIN-01..02, VIEWER-01..02 (this phase's v1 scope)
- `.planning/ROADMAP.md` — phase 1 goal + success criteria
- `.planning/research/SUMMARY.md` — transport decision: mqtt.js 5.x over wss, HiveMQ primary + EMQX failover, full-state snapshot with seq guard, retained + heartbeat; Supabase Realtime as documented fallback; WebRTC rejected

### Codebase
- `.planning/codebase/ARCHITECTURE.md` — existing layered shell → UI → domain modules → localStorage structure
- `.planning/codebase/CONVENTIONS.md` — default-export function components, CSS-variable theming from `src/themes.ts`, `bingo-*` localStorage keys
- `.planning/codebase/INTEGRATIONS.md` — confirms zero network calls today; this phase introduces the first
- `.planning/codebase/STRUCTURE.md` — where new code goes

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/themes.ts` + CSS-variable theming: viewers can reuse the whole theme picker locally (D-04) without new styling work
- `src/App.tsx` history strip + hero card: the viewer's big letter/number and history strip are the same visual language, already responsive and high-contrast
- `src/jokes.ts` frases banner: available for viewers too if wanted later (not in Phase 1 scope)
- `vite.config.ts` VitePWA: viewers are the same installable PWA, so the viewer route ships in the existing bundle

### Established Patterns
- localStorage keys prefixed `bingo-*` — viewer room id and viewer theme follow the same convention
- Functional-updater state, timers in refs — sync subscription lifecycle should follow (subscribe on mount, unsubscribe on unmount)
- No tests, no linter; `tsc -b` strict is the only gate

### Integration Points
- Master publish hook belongs next to the existing `draw`/`undo`/`reset` handlers in `src/App.tsx`
- Viewer mode is a new route/entry (e.g. `?room=<word>`) reusing the same PWA shell
- Theme state already lives in `src/themes.ts`; viewer theme selection reuses it

</code_context>

<specifics>
## Specific Ideas

- Room word is a random pt-BR word (boss's choice) — readable and typeable as fallback
- "we display bingo in the users too" → BINGO state mirrors to viewers, cleared by next draw
- Accessibility driver: elders with hearing loss, people far away or in noisy rooms — visual channel only, big type, high contrast

</specifics>

<deferred>
## Deferred Ideas

- Wake-lock / keep-screen-on (v2, VWR-01)
- Sound / TTS announcements (v2, VWR-02)
- Reconnect UX polish, broker failover, real-device verification (Phase 2)
- Multi-master or viewer-initiated draws (out of scope per PROJECT.md)

</deferred>

---

*Phase: 01-Live Sync — Draw Once, Mirrored Everywhere*
*Context gathered: 2026-12-17*
