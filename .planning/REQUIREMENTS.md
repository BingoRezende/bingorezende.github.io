# Requirements: Bingo Caller

**Defined:** 2026-12-17
**Core Value:** The currently drawn number is instantly readable on every phone at the table.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Sync

- [ ] **SYNC-01**: Master publishes a full-state snapshot `{v, seq, current, history}` on every draw/undo/reset to topic `bingo/<room>/state` (retained + heartbeat)
- [ ] **SYNC-02**: Viewer applies a snapshot only when its `seq` is newer than the last applied one (self-heals after sleep, reconnect, broker restart)
- [ ] **SYNC-03**: Viewer never publishes game state — presence-only publishing (retained `bingo/<room>/presence/<clientId>` + empty-payload LWT, D-06) is authorized by the boss 2026-12-19; the viewer publishes nothing else, mechanically enforced by `scripts/check-readonly.mjs`

### Join

- [ ] **JOIN-01**: Master shows a QR code encoding the viewer URL with an unguessable random room id
- [ ] **JOIN-02**: A viewer joining mid-game sees the current state immediately (retained message, no handshake)

### Viewer

- [ ] **VIEWER-01**: Viewer displays the current letter + number large and high-contrast, plus the draw history
- [ ] **VIEWER-02**: Viewer displays a connection status pill (live / reconnecting) so a stale display is never mistaken for live

### Resilience

- [ ] **RES-01**: Viewer keeps the last known state and reconnects with backoff when the broker drops
- [ ] **RES-02**: Broker failover HiveMQ → EMQX on connect timeout

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Viewer polish

- **VWR-01**: Wake-lock / keep-screen-on while a game is live
- **VWR-02**: Sound / TTS announcement channel for noisy rooms

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Authentication / accounts | Personal one-time use; adds friction with no value |
| End-to-end encryption | Content is bingo numbers; security explicitly not a concern |
| Multi-master / viewer-initiated draws | Single source of truth keeps sync trivial |
| Persistent game archive across events | One-off use; localStorage per device suffices |
| Self-hosted relay server | Last resort only; free public brokers cover the need |
| Bluetooth mesh | Not available to browser apps |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| SYNC-01 | Phase 1 | Pending |
| SYNC-02 | Phase 1 | Pending |
| SYNC-03 | Phase 1 | Pending |
| JOIN-01 | Phase 1 | Pending |
| JOIN-02 | Phase 1 | Pending |
| VIEWER-01 | Phase 1 | Pending |
| VIEWER-02 | Phase 2 | Pending |
| RES-01 | Phase 2 | Pending |
| RES-02 | Phase 2 | Pending |

Coverage: 9/9 v1 requirements mapped, no orphans.

---
*Requirements defined: 2026-12-17*
*Last updated: 2026-12-20 — SYNC-03 re-worded during plan 01-03 execution (presence-only publishing authorized by D-06)*