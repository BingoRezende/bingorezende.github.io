# Walking Skeleton — Bingo Caller

**Phase:** 1
**Generated:** 2026-12-19

## Capability Proven End-to-End

A companion phone that scans the master's QR code instantly mirrors the live game — the
currently drawn letter + number and the full draw history — and updates within a beat of
every draw, undo, reset, and BINGO announcement on the master.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | React 18 + TypeScript + Vite PWA (existing) | Brownfield — the caller app already ships; Phase 1 extends it, no framework change (D-12: no component library) |
| Data layer | **No database.** Two real persistence surfaces: (1) localStorage (`bingo-history`, `bingo-room`, `bingo-broker`, `bingo-theme`) on each device; (2) the public MQTT broker's **retained message store** as the wire-state database | PROJECT.md: $0, one-off personal event. The broker's retained store is the phase's "database read/write": master writes a retained snapshot, every viewer reads it on subscribe (JOIN-02) |
| Transport | mqtt.js 5.18.0 over `wss://` to free public brokers (HiveMQ primary `wss://broker.hivemq.com:8884/mqtt`, EMQX failover `wss://broker.emqx.io:8084/mqtt`; user-overridable per D-08) | Live-probed HIGH confidence; retained delivery 6/6 to fresh clean-session subscribers on both defaults |
| Wire contract | Master owns all state; publishes full snapshot `{v, seq, current, history, bingo}` retained on `bingo/<room>/state`; viewers apply iff `seq` is strictly newer | D-07 (amended 2026-12-19, boss-authorized `bingo` field). One-way door: changing it later needs a coordinated viewer update |
| Auth | None — anonymous MQTT connect; room id (bare pt-BR word, D-01/Q1=B) is the only access token | PROJECT.md: accounts explicitly out of scope; collision risk boss-accepted 2026-12-19 |
| Routing | One `URLSearchParams` read in `src/main.tsx`: `?room=` present → `<ViewerApp/>`, else `<App/>` | No router for a two-mode app; viewer identity persists to `bingo-room` so installed PWAs survive `start_url: "/"` |
| Styling | Existing hand-authored 18-theme CSS-custom-property system (`src/themes.ts` → `var(--token)` in `src/index.css`) | D-12: extend, don't fork. Viewers get all 18 themes free (D-04) |
| Testing | No framework. `tsc -b` strict + `scripts/sync-smoke.mjs` headless broker harness + `scripts/check-readonly.mjs` gate | Introducing Vitest mid-phase is an unmade scope decision; the smoke harness delivers the wire assertions in one plain-JS file |
| Deployment target | Static PWA build (`pnpm build`) — local `pnpm dev` / `pnpm preview` is the documented full-stack run; hosting is any static file server | Personal one-off event; no infra budget. Phase 1 verifies on real phones over the public brokers |

## Stack Touched in Phase 1

- [x] Project scaffold — existing (React/Vite/PWA); Phase 1 adds `mqtt@5.18.0` + `qrcode.react@4.2.0` (pinned; mqtt gated by blocking-human legitimacy checkpoint)
- [x] Routing — one real branch: `?room=` selects ViewerApp vs master App (`src/main.tsx`)
- [x] "Database" — one real read AND write: master writes retained snapshot to `bingo/<room>/state`; fresh viewer reads it on subscribe (no handshake); localStorage persists room/broker/history per device
- [x] UI — real interaction wired end-to-end: hold-to-draw → publish → viewer hero/history mirror; BINGO button → overlay; theme picker per device
- [x] Deployment — documented local full-stack run: `pnpm dev` (master) + viewer URL on a second phone; `pnpm build && pnpm preview` for the production path

## Out of Scope (Deferred to Later Slices)

> Phase 2 ("Trustworthy at the Table") owns resilience — Phase 1 must not pretend to be
> finished at that level:

- Reconnect UX polish, automatic reconnect with backoff, broker failover HiveMQ→EMQX (RES-01/RES-02)
- Mobile backgrounding / visibilitychange recovery (real-device verified in Phase 2)
- Viewer connection-status pill as a live indicator beyond the Phase-1 honesty labels (VIEWER-02)
- Wake-lock / keep-screen-on (VWR-01), sound/TTS announcements (VWR-02)
- Room-id entropy (rejected by boss Q1=B, 2026-12-19 — do not re-add), broker credentials (Q3=A — later decision)
- Multi-master, viewer-initiated draws, E2E encryption, accounts (PROJECT.md out of scope)
- Presence accuracy engineering (count stays an estimate, D-10)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its
architectural decisions:

- Phase 2: **Trustworthy at the Table** — viewer survives broker drops, mobile backgrounding,
  and broker failover without ever lying about freshness (RES-01, RES-02, VIEWER-02). Builds on
  this skeleton's retained-snapshot contract and status-pill honesty model; adds exponential
  backoff with jitter, visibilitychange reconnect, and the HiveMQ→EMQX failover path.
