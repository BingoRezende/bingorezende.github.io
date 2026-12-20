---
phase: "1"
slug: "live-sync-draw-once-mirrored-everywhere"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: true
wave_0_complete: false
created: "2026-12-19"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | none installed — Node 24 built-in test runner (`node:test`) for domain tests + plain-`.mjs` harnesses in `scripts/` for broker behaviour |
| **Config file** | none — `node --test tests/sync.test.mjs` needs no config; `tsconfig.json` `include: ["src"]` deliberately excludes `tests/` and `scripts/` |
| **Quick run command** | `node --test tests/sync.test.mjs` |
| **Full suite command** | `node --test tests/sync.test.mjs && node scripts/sync-smoke.mjs && node scripts/sync-smoke.mjs --heartbeat && node scripts/check-readonly.mjs && ./node_modules/.bin/tsc -p tsconfig.json --noEmit && pnpm build` |
| **Estimated runtime** | unit tests < 1 s; sync-smoke ~15-30 s (real public broker); heartbeat mode ~10 s; full suite < 1 min |

---

## Sampling Rate

- **After every task commit:** quick run command + `node scripts/check-readonly.mjs`
- **After every plan wave:** full suite command
- **Before `/gsd:verify-work`:** full suite must be green
- **Max feedback latency:** < 1 s for the unit suite; broker assertions are network-bound by design

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-0 | 01 | 1 | — | T-01-SC | mqtt@5.18.0 + qrcode.react@4.2.0 pinned exactly, boss-approved | manual_procedural | npm registry check (done by orchestrator) | ✅ | ✅ green (pre-approved by boss) |
| 01-01-1 | 01 | 1 | SYNC-01, SYNC-02, JOIN-02 | T-01-03 | parseSnapshot never throws; seq guard drops regressions; retained replay to fresh subscriber | unit + integration | `node --test tests/sync.test.mjs && node scripts/sync-smoke.mjs && node scripts/sync-smoke.mjs --heartbeat` | ✅ | ✅ green |
| 01-01-2 | 01 | 1 | VIEWER-01 | — | viewer never writes the master's history key; empty state; shape+text status | integration (fail-closed grep gate) | `sh -c 'test -f src/ViewerApp.tsx && ! grep -q "bingo-history" src/ViewerApp.tsx'` | ✅ | ✅ green |
| 01-01-3 | 01 | 1 | SYNC-03 | T-01-01 | viewer publishes no game state — mechanically enforced | static check | `node scripts/check-readonly.mjs` | ✅ | ✅ green |
| 01-03-1 | 01 | 3 | VIEWER-01 (BINGO, D-05) | T-01-08 | BINGO rides the seq-guarded stream; regressed snapshot cannot resurrect the overlay | unit (TDD RED→GREEN) + integration | `node --test tests/sync.test.mjs && node scripts/sync-smoke.mjs` | ✅ | ✅ green |
| 01-03-2 | 01 | 3 | — (D-06/D-10) | T-01-09 | viewer count is a broker-derived estimate; viewer's only publish is presence | unit + live broker probe | `node --test tests/sync.test.mjs` (+ ad-hoc presence probe vs HiveMQ) | ✅ | ✅ green |
| 01-03-3 | 01 | 3 | SYNC-03, VIEWER-02 | T-01-08 | status is shape + text; master LIVE requires an echoed own-topic message | static check + full suite | `node scripts/check-readonly.mjs && ./node_modules/.bin/tsc -p tsconfig.json --noEmit && pnpm build` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

*Existing infrastructure covers all phase requirements — no framework install was needed; `node:test` ships with Node 24 and the `scripts/*.mjs` harnesses are plain JS outside `src/`.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Draw on master mirrors on a viewer phone within ~1-2 s | SYNC-01 | Needs two physical phones/browsers; browser-side WebSocket behaviour cannot be probed headlessly here | Open the master, hold-draw a number; a viewer at `<origin>?room=<word>` must show letter+number with no action |
| Viewer keeps updating after a master reload | SYNC-02 (cross-reload) | Same | Reload the master, draw again; the viewer must keep updating (seq does not reset) |
| Hollow-dot "NOT LIVE" appears when the broker is unreachable; last number stays on screen | VIEWER-01 | Needs a real network failure | Block the broker (offline WiFi) and observe the status pill |
| Theme picker opens from the viewer footer and changes only this device's theme | VIEWER-01 / D-04 | Visual check | Tap the footer line on a viewer, pick a theme, confirm the master's theme is unchanged |
| BINGO on the master shows the overlay on every joined viewer; the master's next draw or reset clears it; no viewer-side dismiss exists (D-05) | VIEWER-01 | Needs two physical phones | Press BINGO on the master; every viewer shows BINGO; draw the next number; every viewer's overlay clears without any viewer action |
| Master viewer count reads "No viewers yet" at zero and "{n} watching" with viewers open; the title attribute names it a broker-derived estimate (D-06/D-10) | — | Needs two+ devices | Open two viewers; close one cleanly; watch the master's count stat |
| Master pill shows LIVE only once the broker echo of its own topic arrives; RECONNECTING is honest-but-terminal until Phase 2 (reconnectPeriod:0) | SYNC-01 | Needs a live session + network control | Watch the pill on load (CONNECTING → LIVE); block the broker mid-game and observe RECONNECTING (no auto-recovery in Phase 1) |
| BINGO overlay text does not clip or wrap at a 320px viewport | VIEWER-01 | Visual check at a real viewport | Open a viewer at 320px width while BINGO is armed |

---

## Bundle Measurement (replaces research Assumption A5)

Measured 2026-12-19 with `pnpm build` (tsc -b strict + vite build 6, mqtt@5.18.0 installed):

| Asset | Raw | gzip |
|-------|-----|------|
| `dist/assets/index-*.js` | 525.71 kB | 164.10 kB |
| `dist/assets/index-*.css` | 13.34 kB | 3.25 kB |
| Precache total (11 entries) | 566.79 KiB | — |

Research A5 projected "app JS ≈ 3× today" (today: 159,697 raw / 51,836 gzip). Measured: **3.29× raw / 3.17× gzip** — the projection held. mqtt.js ships as one prebundled ESM blob, so tree-shaking cannot shrink it; the ~104 kB gzip floor is inherent. Accepted for a personal PWA.

## Broker observation (2026-12-19)

- `wss://broker.hivemq.com:8884/mqtt` (the default): retained replay to a fresh clean-session subscriber **works** (assertions (a)-(d) all PASS).
- `wss://broker.emqx.io:8084/mqtt`: live pub/sub works, but retained messages are **not** delivered to fresh subscribers (probed with QoS 0 and QoS 1, multiple clients). The 2026-12-18 research recorded retained working on both; EMQX public has changed since. JOIN-02 therefore depends on the default broker (or any broker that stores retained). Recorded, not worked around — D-08's configurable broker is the mitigation path.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references (none missing)
- [x] No watch-mode flags
- [x] Feedback latency < 1s (unit suite)
- [ ] `nyquist_compliant: true` set in frontmatter (validate-phase owns this)

**Approval:** pending — plan 01-01 executed with all automated gates green 2026-12-19
