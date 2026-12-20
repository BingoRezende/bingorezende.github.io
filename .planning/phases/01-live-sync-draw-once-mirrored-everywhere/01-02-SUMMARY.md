---
phase: 01-live-sync-draw-once-mirrored-everywhere
plan: 02
subsystem: join
tags: [qr, join, mqtt, broker-override, react, vite, pwa, accessibility]

requires: ["01-01 (src/sync.ts, src/room.ts, src/brokers.ts, src/ViewerApp.tsx, scripts/*, tests/sync.test.mjs)"]
provides:
  - "src/sync.ts → joinUrl({origin, pathname, room, brokerUrl, isDefaultBroker}) — the join-QR value builder"
  - "src/brokers.ts → loadBroker() honours a saved custom URL; saveBrokerUrl(raw); clearBroker()"
  - "src/App.tsx → master join sheet (QRCodeSVG + typeable fallback) and master \"Sync server\" broker sheet (D-08)"
  - "src/main.tsx → viewer-mode resolution: ?room= wins and persists; bingo-mode marker lets an installed PWA resume"
  - "src/ViewerApp.tsx → empty-room degradation (never connects, never publishes) + .viewer-empty-hint"
affects: [01-03, phase-2-reconnect]

actuals:
  tokens: 5652            # chars/4 over the realized diff (jj diff --git --from qyvpours = 22,609 chars)
  tasks: 3
  commits: 3              # jj change ids; git HEAD is detached/stale by design in this colocated repo

tech-stack:
  added: []               # qrcode.react@4.2.0 was pinned in 01-01; this plan is its first use
  patterns: [pure url-builder in the domain module so the QR value is unit-tested headlessly, storage-marker discriminator for viewer mode, sheet markup copied from the existing theme-backdrop/theme-sheet convention]

key-files:
  created: []
  modified: [src/App.tsx, src/ViewerApp.tsx, src/main.tsx, src/brokers.ts, src/sync.ts, src/index.css, tests/sync.test.mjs]

key-decisions:
  - "Viewer mode is discriminated by a new per-device localStorage key `bingo-mode` — the plan requires resume-without-params but specified no discriminator; without one the master would open as a viewer on every reload"
  - "QR value built by a pure exported joinUrl() in src/sync.ts rather than inline in App.tsx, so the conditional &broker= rule is unit-tested"
  - "&broker= appended only when the resolved master broker is not one of DEFAULT_BROKERS (OQ3) — default-path QR stays short"
  - "Anonymous brokers only in Phase 1 — no username/password fields (boss Q3=A, 2026-12-19), deliberate scope boundary"
  - "Viewer gains no broker control (D-08) and never references the master's history key (Pitfall 4)"

requirements-completed: [JOIN-01]

coverage:
  - id: D1
    description: "Join QR encodes <origin><pathname>?room=<word> with a conditional &broker= (JOIN-01, OQ3)"
    requirement: "JOIN-01"
    verification:
      - kind: unit
        ref: "node --test tests/sync.test.mjs — joinUrl default path has no broker segment; custom path appends an encoded one"
        status: pass
      - kind: other
        ref: "./node_modules/.bin/tsc -p tsconfig.json --noEmit — exit 0"
        status: pass
    human_judgment: true
    rationale: "Scanning from a real phone camera needs a physical device; no browser/QR harness exists in this repo"
  - id: D2
    description: "Typeable room-word fallback with the locked copy (D-02)"
    requirement: "JOIN-01"
    verification: []
    human_judgment: true
  - id: D3
    description: "Viewer storage-resume: param wins, bingo-room/bingo-broker resume on a param-less load (Pitfall 3)"
    requirement: "JOIN-01"
    verification:
      - kind: unit
        ref: "loadBroker falls back on empty/unparseable/invalid storage; saveBrokerUrl round-trips; clearBroker restores the default (3 new node:test cases)"
        status: pass
    human_judgment: true
    rationale: "The installed-PWA reopen path can only be proven on a real device"
  - id: D4
    description: "Master broker settings sheet (D-08) with validation, apply, and a reset disabled while default is active"
    requirement: "JOIN-01"
    verification:
      - kind: unit
        ref: "isValidBrokerUrl rejects \"hello\" and ws:// under https; saveBroker refuses an invalid URL and leaves the default in place"
        status: pass
    human_judgment: true
    rationale: "Reconnect-on-new-broker behaviour needs a live browser session"

duration: 32min
completed: 2026-12-20
status: complete
---

# Phase 01 Plan 02: Join Sheet, QR and Broker Settings Summary

**The front door shipped: a master-side join sheet rendering a scannable QRCodeSVG of `<origin><pathname>?room=<word>` (plus `&broker=` only on a non-default broker), a typeable room-word fallback, a validated master-only broker override, and a viewer that resumes its room from storage on a param-less load.**

## Performance

- **Duration:** ~32 min (22:25Z → 22:58Z approx)
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 7 (0 created)
- **Verification:** every automated gate below exits 0; suite grew 9 → 14 with no regression

## Accomplishments

- **Master join sheet** (`src/App.tsx`): a new 44×44 `.theme-toggle` header icon (aria-label + title "Show join QR code") opens a sheet copying the existing `theme-backdrop` / `theme-sheet` / `role="dialog"` / `stopPropagation` convention. It renders `QRCodeSVG` with the plan-mandated props (`size={240} level="M" marginSize={4}` — not the deprecated `includeMargin`) and `fgColor`/`bgColor` taken from the live theme object (`getTheme(themeId).text` / `.surface`, i.e. the same values the theme effect writes into the CSS custom properties — passed as real hex rather than `var(--…)` because CSS variables are not resolved inside SVG presentation attributes). Below it: the locked sublabel "Point a phone's camera at this code." and the D-02 fallback block "Camera trouble? Type this instead:" + the room word (`overflow-wrap: anywhere`, `user-select: all`) + "bingo caller · room {word}".
- **Conditional broker param (OQ3):** the QR value is now built by a pure exported `joinUrl()` in `src/sync.ts`, so the "append `&broker=` only when the master is not on a default broker" rule is unit-tested instead of asserted in prose. The wire contract `{v, seq, current, history, bingo}` is untouched — 01-03 depends on it.
- **Viewer storage-resume** (`src/main.tsx`): `?room=` wins and overwrites `bingo-room`; `?broker=` overwrites `bingo-broker`; a device that previously declared viewer mode resumes both from storage with no params, so an installed PWA (`start_url: "/"`) still joins (Pitfall 3).
- **Viewer degradation** (`src/ViewerApp.tsx`): an empty room never connects — no client, no publish, no crash — and renders a gentle next-action hint under the locked empty-state copy. The seq guard, the read-only discipline and the theme picker are unchanged.
- **Broker settings sheet (D-08)** (`src/App.tsx` + `src/brokers.ts`): master-only "Sync server" sheet listing the two defaults tagged "Default", a custom input whose placeholder is the exact `wss://your-broker.example.com:8084/mqtt` shape (Pitfall 6), the locked hint copy, "Use this server" (disabled while the value fails `isValidBrokerUrl`) and "Back to default" (`.btn-ghost`, disabled while the default is active). Applying reconnects the publisher + echo subscriber and republishes state, because both effects are now keyed on `broker.url`. No username/password fields — anonymous brokers only in Phase 1 (boss Q3=A).
- **Tests 9 → 14:** `joinUrl` default vs custom, `loadBroker` falling back on empty / unparseable / invalid storage, `saveBrokerUrl` → `loadBroker` round-trip with `clearBroker`, and `saveBroker` refusing an invalid URL. All use a fake `globalThis.localStorage`, no framework added.
- **CSS:** two new section banners appended (`/* ---------- master join sheet … ---------- */`, `/* ---------- master broker settings sheet (D-08) ---------- */`) plus `.viewer-empty-hint`; no existing rule was restyled.

## Task Commits

Committed with **jj** (colocated Jujutsu repo — git HEAD is detached and stale by design; jj identities are the commit identity here). `jj st` reports a clean working copy:

| Task | jj change id | commit id | description | files |
|------|--------------|-----------|-------------|-------|
| 1 (tracer) | `qupypqqlszqlorttqpmqwmuvxtpvurql` | `4fee9416` | feat(01-02): join sheet with QR + typeable room fallback, viewer storage-resume | `src/App.tsx`, `src/sync.ts`, `src/brokers.ts`, `src/main.tsx`, `src/index.css`, `tests/sync.test.mjs` |
| 2 | `tokknnlxztrnkwxvnkwzksqltlqtwqvs` | `2dc10cdd` | feat(01-02): master broker settings sheet with validation and safe reset | `src/App.tsx`, `src/index.css` |
| 3 | `mxltmxtnnqyttqtwszxvmzzzsmtxsmsy` | `b133d09a` | fix(01-02): viewer join convergence — param wins, storage resumes, no-room degrades | `src/ViewerApp.tsx`, `src/index.css` |

**Plan metadata commit:** none — `.planning/` is gitignored (`.gitignore` line 6) and `commit_docs: false`; the SDK skip path is the user's deliberate choice, so SUMMARY/STATE/ROADMAP stay untracked.

## Verification Evidence (real output)

```
=== ./node_modules/.bin/tsc -p tsconfig.json --noEmit ===   exit 0 — no "error TS" line
=== pnpm build ===                                           exit 0 — ✓ 36 modules transformed, ✓ built in 5.23s
  dist/index.html                   0.71 kB │ gzip:  0.40 kB
  dist/assets/index-CDuXR00L.css   15.14 kB │ gzip:  3.50 kB
  dist/assets/index-COu_DXkx.js   547.53 kB │ gzip: 171.54 kB
  precache 11 entries (589.85 KiB)
=== node scripts/check-readonly.mjs ===                      exit 0
  PASS src/ViewerApp.tsx publishes nothing (SYNC-03 read-only discipline holds)
=== sh -c 'test -f src/ViewerApp.tsx && ! grep -q "bingo-history" src/ViewerApp.tsx' ===   exit 0
=== node --test tests/sync.test.mjs ===                      tests 14, pass 14, fail 0
  ✔ joinUrl carries the room word and no broker param on a default broker
  ✔ joinUrl appends an encoded &broker= only on a non-default broker
  ✔ loadBroker falls back to the default when storage is empty or unusable
  ✔ saveBrokerUrl then loadBroker round-trips a custom broker
  ✔ saveBroker refuses an invalid URL and leaves the default in place
  (+ the 9 wave-1 cases, all still passing)
=== node scripts/sync-smoke.mjs ===                          exit 0 — ALL PASS
  PASS (a) retained replay to fresh clean-session subscriber — 1 payload(s), seq=1797735853371
  PASS (b) seq guard drops regressions (publish 5,3,5) — received 3, strictly-increasing applied: [5]
  PASS (c) monotonic seq across two publisher sessions (master reload) — A=1797735869054, B=1797735870354
=== node scripts/sync-smoke.mjs --heartbeat ===               exit 0 — ALL PASS
  PASS (d) heartbeat: same-seq republishes are viewer-invisible; retained survives — applied seqs: [1797735874416]
```

Bundle note: master JS 547.53 kB raw / 171.54 kB gzip after adding the QR component (wave 1 measured 525.71 / 164.10 before it) — the QR costs ~21 kB raw / ~7 kB gzip, consistent with the research projection.

## Human verification needed (left OPEN — needs real phones)

Verbatim from the plan's `<verify><human-check>` blocks:

1. (Task 1) "On a real phone: open the master, tap the join icon, scan the QR with a second phone — the viewer opens and shows the hero once a number is drawn. Then open the viewer URL by typing the room word instead of scanning — it joins identically. Then add the viewer to the home screen, close it, reopen from the icon — it still joins (no ?room= in the URL)."
2. (Task 2) "In the settings sheet, enter a bogus URL (e.g. \"hello\") — the apply button refuses it (validation fails, no state change). Enter a valid wss URL — the master reconnects and the status returns to LIVE. \"Back to default\" restores HiveMQ and is disabled when already default."
3. (Task 3) "Open the viewer via ?room=, close it, reopen with no params — it joins the same room. Open a viewer with no params and no storage on a fresh device — it shows the empty state, not a crash."

Note on Task 2's human check: the app currently renders no master status pill (that is 01-03's presence work), so "the status returns to LIVE" has no surface yet — the observable proxy is that draws on the master reach a viewer on the new broker.

## Deviations from Plan

### Auto-added (Rule 2 — missing critical functionality)

**1. New per-device localStorage key `bingo-mode` in `src/main.tsx`**
- **Found during:** Task 1 (viewer storage-resume)
- **Issue:** The plan requires a viewer opened with **no** `?room=` to resume from `bingo-room` (Pitfall 3), but `bingo-room` is written by the master too (`src/App.tsx` resolves and saves its room there). With the query param as the only route discriminator, *every* reload of the master would have opened as a viewer.
- **Fix:** `src/main.tsx` writes `bingo-mode = "viewer"` when it sees `?room=`, and treats a plain load as viewer mode only when that marker is present on the device. Master behaviour is unchanged (it never writes the marker). The key follows the existing `bingo-*` convention and is reversible by removing it.
- **Residual risk (documented, not fixed):** a user who opens the viewer URL on the *master's own* phone marks that device as a viewer and would need to clear site data to get the master back. Out of this plan's scope; flagged for the human check.
- **Commit:** jj change `qupypqql…` (commit id `4fee9416`)

### Protocol notes (not defects)

**2. GSD's git-history probes are meaningless in this colocated jj repo** — `git rev-parse HEAD`, `git log`, `gsd_run check evaluation-scope` cannot see jj commits (git HEAD is detached and stale by design). Per the dispatch protocol this is known-and-expected; commit identity is recorded as jj change ids above and the `plan_head_before/after` ledger fields are N/A. No gate was worked around and no raw git write command was run.

**3. Tracer feedback gate resolved without a halt** — Task 1 is `type="tracer"`; its `<verify>` carries only `<automated>` gates plus a `<human-check>` that requires two physical phones. The orchestrator's dispatch explicitly instructed that the phone-dependent checks are "NOT yours to satisfy — list them verbatim under 'Human verification needed' in SUMMARY.md, left open", so the automated gates were re-run end-to-end after Task 1 (tsc, build, check-readonly, 14/14 tests, smoke a/b/c) and the expansion continued. The phone checks are listed above, open.

**4. No new package installs** — `qrcode.react@4.2.0` and `mqtt@5.18.0` were already pinned exactly by 01-01; T-01-SC's package-legitimacy gate was cleared there and needed no repeat. `package.json` and `pnpm-lock.yaml` are untouched by this plan.

**5. Wave-1 carry-forward respected** — the wire contract was not changed, `src/room.ts` was not modified, the `normaliseRoomWord("a+b#c/d") === "abcd"` test correction was left as-is, and no retained-message workaround was added for EMQX.

## Threat Surface

No new network endpoints, auth paths, or schema changes beyond the plan's own threat register:

- **T-01-07 (accepted by the plan):** the broker sheet accepts an arbitrary host — implemented exactly as the register describes (master-only surface, scheme validated by `isValidBrokerUrl`, anonymous-only in Phase 1, no credential fields).
- **T-01-SC (mitigated in 01-01):** no installs this plan.
- New observation, not a new surface: the join QR now hands room *and* broker identity to anyone who can photograph the master's screen. That is inherent to D-02/D-08 and was already recorded in the plan's trust-boundary table.

## Next Phase Readiness

- `joinUrl()` is the single source of truth for the join QR value; 01-03 should keep using it rather than rebuilding the string.
- `bingo-mode` is a new persisted key on viewer devices — worth naming in the Phase 2 reconnect work if presence adds its own marker.
- The master still has no status pill; the echo subscription in `src/App.tsx` remains a no-op callback awaiting 01-03's presence work.

## Self-Check: PASSED

- All 7 modified files exist on disk and are committed across the three jj commits above (`jj st` reports a clean working copy).
- All three jj commits are ancestors of the working copy (`jj log`: qupypqql… → tokknnlx… → mxltmxtn…), in task order, and `jj st` reports no working-copy changes.
- Every automated `<verify>` command in the plan was run after the final edit and exits 0; real output pasted above.
- The plan's three `<human-check>` blocks are listed verbatim under "Human verification needed", left open — they require physical phones and are the orchestrator's to fold into the phase UAT.

---
*Phase: 01-live-sync-draw-once-mirrored-everywhere*
*Completed: 2026-12-20*