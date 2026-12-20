---
phase: 01-live-sync-draw-once-mirrored-everywhere
plan: 01
subsystem: sync
tags: [mqtt, react, vite, typescript, retained-messages, seq-guard, pwa]

requires: []
provides:
  - "src/sync.ts — Snapshot {v,seq,current,history,bingo}, parseSnapshot, stateTopic, presenceTopicPrefix, nextSeq, connectSync, publishSnapshot, HEARTBEAT_MS"
  - "src/room.ts — ROOM_WORDS (408), normaliseRoomWord, makeRoomId (bare word, no entropy), load/saveRoomId (bingo-room)"
  - "src/brokers.ts — Broker, DEFAULT_BROKERS (hivemq+emqx), isValidBrokerUrl, load/saveBroker (bingo-broker)"
  - "src/ViewerApp.tsx — read-only viewer: seq-guarded mirror, empty state, shape+text status, local theme picker"
  - "scripts/sync-smoke.mjs + scripts/check-readonly.mjs — headless broker harness and SYNC-03 gate"
affects: [01-02, 01-03, phase-2-reconnect]

actuals:
  tokens: 15909        # chars/4 over the realized diff (jj diff --from wnowmwtq --git = 63,636 chars)
  tasks: 4             # tasks 0-3 (task 0 = pre-approved checkpoint; tasks 1+2 share one commit, see Deviations)
  commits: 4           # jj change ids, measured from jj log (git HEAD is stale/detached in this colocated repo)

tech-stack:
  added: [mqtt@5.18.0 (exact), qrcode.react@4.2.0 (exact, unused until plan 02/03)]
  patterns: [domain camelCase.ts module with load/save over bingo-* key, validate-on-read never throws, effect-mirrors-state publish, query-param route branch]

key-files:
  created: [src/sync.ts, src/room.ts, src/brokers.ts, src/ViewerApp.tsx, scripts/sync-smoke.mjs, scripts/check-readonly.mjs, tests/sync.test.mjs]
  modified: [src/App.tsx, src/main.tsx, src/index.css, package.json, pnpm-lock.yaml]

key-decisions:
  - "Room id is a bare pt-BR word, NO entropy suffix (boss Q1=B, 2026-12-19) — enforced, not added"
  - "Wire contract {v,seq,current,history,bingo} — bingo is the boss-authorized D-07 amendment"
  - "seq = Math.max(Date.now(), lastSeq+1) — survives master reload (Pitfall 5), proven by smoke assertion (c)"
  - "reconnectPeriod:0 in Phase 1 — Phase 2 owns backoff (Pitfall 7)"
  - "Master LIVE derives from own-topic echo subscription, never from publish() (Pitfall 9)"

patterns-established:
  - "Domain module shape: camelCase.ts, named exports, load*/save* over a bingo-* key, never throws"
  - "Smoke harnesses live in scripts/*.mjs (plain JS, outside tsconfig include) and import the real src/*.ts via Node 24 type stripping"

requirements-completed: [SYNC-01, SYNC-02, JOIN-02, VIEWER-01, SYNC-03]

coverage:
  - id: D1
    description: "Draw-once-mirrored-everywhere wire: retained full-snapshot broadcast, seq-guarded viewer apply, monotonic seq across master reload, 25s same-seq heartbeat"
    requirement: "SYNC-01/SYNC-02/JOIN-02"
    verification:
      - kind: integration
        ref: "node scripts/sync-smoke.mjs (assertions a/b/c vs wss://broker.hivemq.com:8884/mqtt)"
        status: pass
      - kind: integration
        ref: "node scripts/sync-smoke.mjs --heartbeat (assertion d)"
        status: pass
      - kind: unit
        ref: "node --test tests/sync.test.mjs (9/9)"
        status: pass
    human_judgment: false
  - id: D2
    description: "SYNC-03 read-only viewer discipline, mechanically enforced"
    requirement: "SYNC-03"
    verification:
      - kind: other
        ref: "node scripts/check-readonly.mjs"
        status: pass
      - kind: other
        ref: "sh -c 'test -f src/ViewerApp.tsx && ! grep -q bingo-history src/ViewerApp.tsx'"
        status: pass
    human_judgment: false
  - id: D3
    description: "Viewer display contract: empty state copy, shape+text status (CONNECTING/LIVE/NOT LIVE), hero + history strip, footer theme entry (44px, per-device theme)"
    requirement: "VIEWER-01"
    verification: []
    human_judgment: true
    rationale: "Readability-at-distance, 44px target feel, and hollow-dot status honesty need a human eye on a real phone; no browser harness exists in this repo"
  - id: D4
    description: "End-to-end two-phone draw→mirror within ~1-2s, surviving master reload"
    verification: []
    human_judgment: true
    rationale: "Plan's human-check requires two physical phones/browsers; browser-side WebSocket behaviour was not probed headlessly in this environment"

duration: 61min
completed: 2026-12-20
status: complete
---

# Phase 01 Plan 01: Live Sync Vertical Slice Summary

**Retained full-snapshot MQTT sync proved end-to-end: mqtt@5.18.0 over wss, seq-guarded read-only viewer, 25s same-seq heartbeat, all wire assertions passing against the live HiveMQ broker.**

## Performance

- **Duration:** ~61 min
- **Started:** 2026-12-19T21:10 local (-04) ≈ 2026-12-20T01:10Z
- **Completed:** 2026-12-20T02:11Z
- **Tasks:** 4 (0 checkpoint pre-approved, 1 tracer/TDD, 2 auto, 3 auto)
- **Files modified:** 12 (7 created, 5 modified)

## Accomplishments

- The phase's architecture proof: a draw on the master publishes a retained `{v,seq,current,history,bingo}` snapshot on `bingo/<room>/state`; a viewer at `?room=<word>` mirrors it through a strictly-newer-seq guard. Proven headlessly against the real default broker (all four smoke assertions PASS).
- Three new domain modules following the codebase's own shape: `src/room.ts` (408-word pt-BR pool, `[a-z0-9-]` normalisation so `+`/`#`/`/` can never reach a topic), `src/brokers.ts` (wss-required validation, ws:// refused under https), `src/sync.ts` (parseSnapshot never throws; nextSeq survives master reload).
- `src/ViewerApp.tsx`: read-only display with the exact empty-state copy, shape+text status (hollow/filled dot + uppercase label, never hue alone), auto-scrolled history strip, per-device theme picker reachable from the 44px footer entry. Never touches the master's persisted game.
- `src/App.tsx`: publish effect sibling to the history mirror, own-topic echo subscription (the only honest LIVE signal, Pitfall 9), 25s heartbeat republishing the SAME seq.
- TDD discipline held: RED commit (4 target assertions failing, classifier verdict `RED_EVIDENCE_OK`) → GREEN commit (9/9 passing) → no REFACTOR needed.

## Task Commits

Committed with **jj** (colocated Jujutsu repo; git HEAD is detached/stale by design — GSD's git-based probes would report no-matching-commits, which is expected here, recorded as a known-and-expected deviation):

1. **Task 0: mqtt/qrcode legitimacy gate** — jj `57856045` (chore) — PRE-APPROVED BY BOSS ("install qrcode and mqtt libs"); orchestrator verified npm registry independently; installed `mqtt@5.18.0` + `qrcode.react@4.2.0` pinned EXACTLY with pnpm (`--save-exact`; no npm lockfile created)
2. **Task 1 RED** — jj `ef40403b` (test) — 9 node:test cases; 4 target assertions fail on values (ERR_ASSERTION), evidence file `01-01-RED-EVIDENCE.json`, classifier: `RED_EVIDENCE_OK`
3. **Task 1+2 GREEN** — jj `7b5b7049` (feat) — full vertical slice; 9/9 tests, tsc clean, pnpm build green, smoke (a)-(d) PASS
4. **Task 3** — jj `82ad28d2` (chore) — `scripts/check-readonly.mjs` SYNC-03 gate + ViewerApp comment fix (the literal `bingo-history` string in a comment tripped the plan's fail-closed grep gate)

**Plan metadata commit:** none — `.planning/` is gitignored in this repo (`.gitignore` line 6), so SUMMARY/STATE/ROADMAP stay untracked by the user's deliberate choice (SDK skip path `skipped_gitignored`).

## Verification Evidence (real output)

```
=== tsc -p tsconfig.json --noEmit ===        exit 0 (no "error TS")
=== pnpm build ===                            exit 0 — dist JS 525.71 kB raw / 164.10 kB gzip; CSS 13.34/3.25 kB
=== node scripts/sync-smoke.mjs ===            exit 0 — broker wss://broker.hivemq.com:8884/mqtt
  PASS (a) retained replay to fresh clean-session subscriber — 1 payload(s), seq=1797732508656
  PASS (b) seq guard drops regressions (publish 5,3,5) — received 3, strictly-increasing applied: [5]
  PASS (c) monotonic seq across two publisher sessions (master reload) — A=1797732523886, B=1797732525217
=== node scripts/sync-smoke.mjs --heartbeat === exit 0
  PASS (d) heartbeat: same-seq republishes are viewer-invisible; retained survives — applied seqs: [1797732531614]; retained replay after republishes: yes
=== node scripts/check-readonly.mjs ===        exit 0 — PASS src/ViewerApp.tsx publishes nothing (SYNC-03)
=== ViewerApp grep gate ===                     exit 0
=== node --test tests/sync.test.mjs ===        9 tests, 9 pass, 0 fail
```

## Human verification needed (left OPEN — needs two phones)

Verbatim from the plan's `<verify><human-check>` blocks:

1. (Task 1) "On two phones (or two browser profiles): open the master, hold-draw a number, and confirm a viewer opened at the viewer URL shows the letter+number within ~1-2s with no action on the viewer. Then reload the master and draw again — the viewer must keep updating (seq does not reset)."
2. (Task 2) "Viewer shows 'Waiting for the caller' before any draw; after a draw the hero fills; the hollow-dot 'NOT LIVE' label appears when the broker is unreachable and the last number stays on screen; the theme picker opens from the footer and changes only this device's theme."

## Broker reachability findings

- `wss://broker.hivemq.com:8884/mqtt` (the app default, `DEFAULT_BROKERS[0]`): reachable; retained replay works; all assertions PASS.
- `wss://broker.emqx.io:8084/mqtt`: reachable, live pub/sub works — but retained messages are **NOT** delivered to fresh clean-session subscribers (probed QoS 0 and QoS 1, 2026-12-19). The research doc recorded retained 6/6 on EMQX on 2026-12-18; it has changed. Assertion (a) was NOT run as PASS against EMQX — it FAILs there and that is recorded in `deferred-items.md` and `01-VALIDATION.md`. JOIN-02 holds on the default broker.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Plan behavior example `normaliseRoomWord("a+b#c/d") -> "abc"` is internally inconsistent**
- **Found during:** Task 1 (RED)
- **Issue:** The plan's own rule (keep `[a-z0-9-]`) yields `"abcd"` for that input, not `"abc"` — the example contradicts the rule.
- **Fix:** Implemented the rule; test asserts `"abcd"` with a comment citing the discrepancy.
- **Commit:** ef40403b / 7b5b7049

**2. [Rule 1 - Bug] ViewerApp header comment contained the literal `bingo-history`, tripping the plan's fail-closed grep gate**
- **Found during:** Task 3 verify
- **Issue:** `grep -q "bingo-history" src/ViewerApp.tsx` matched a comment.
- **Fix:** Reworded the comment; gate now passes.
- **Commit:** 82ad28d2

**3. [Rule 3 - Blocking] Node ESM cannot resolve extensionless TS imports**
- **Found during:** Task 1 (GREEN)
- **Issue:** `node --test` (type stripping) failed on `import "./room"` inside src/sync.ts.
- **Fix:** `import "./room.ts"` — legal here because tsconfig sets `allowImportingTsExtensions: true`; tsc and Vite accept it.
- **Commit:** 7b5b7049

**4. [Protocol note] Tasks 1 and 2 share a single feat commit**
- The ViewerApp display contract (Task 2's scope) was authored in final form during Task 1's GREEN phase; retroactively splitting one file's content across two commits would have been artificial. Both tasks' acceptance criteria were verified against the committed tree (grep gate, tsc, smoke).

**5. [Protocol note] GSD git-history probes are meaningless here**
- `gsd_run check evaluation-scope` / `git rev-parse HEAD` cannot see jj commits (git HEAD detached and stale in this colocated repo). Per the vcs protocol this is known-and-expected; commit identity is recorded as jj change ids above. The `plan_head_before/after` ledger fields are likewise N/A.

**Total deviations:** 3 auto-fixed (2 Rule 1, 1 Rule 3) + 2 protocol notes. **Impact:** none on scope; all fixes necessary for the plan's own gates to pass.

## Checkpoint handling

- **Task 0 (`checkpoint:human-verify`, `gate="blocking-human"`, T-01-SC):** PRE-APPROVED BY BOSS before dispatch ("install qrcode and mqtt libs"); orchestrator re-verified against the npm registry (mqtt@5.18.0, repo git://github.com/mqttjs/MQTT.js.git, no postinstall; qrcode.react@4.2.0 = zpao). Installed pinned exactly with pnpm; pnpm-lock.yaml updated; no npm lockfile created. Approved-by: boss.
- No other checkpoint in this plan; no auth gates encountered.

## Issues Encountered

- pnpm 12 store-location mismatch (node_modules linked from `~/.local/share/pnpm/store/v11`): resolved with `--store-dir /home/nardo/.local/share/pnpm/store/v11` to keep the existing store. Recorded in deferred-items (pnpm-workspace.yaml `allowBuilds` placeholder is unfilled — left untouched, out of scope).
- EMQX retained-message behaviour change — see Broker reachability findings.

## Next Phase Readiness

- The wire contract `{v,seq,current,history,bingo}` is live and one-way (reversibility rating stands). Plans 01-02 (join sheet/QR/broker settings) and 01-03 (BINGO/presence) build on `src/sync.ts`, `src/room.ts`, `src/brokers.ts` as-is.
- `qrcode.react@4.2.0` is installed but intentionally unused until the join sheet lands.
- Open human checks above must clear before the phase is called done.

## Self-Check: PASSED

- All 9 key files exist on disk (verified with `[ -f ]`).
- All 4 jj commits exist (jj log above): 57856045 chore install, ef40403b test(RED), 7b5b7049 feat(GREEN), 82ad28d2 chore(task 3). TDD order holds: test(01-01) precedes feat(01-01) in ancestry.
- All six anchor verify commands exit 0 with real output pasted above; the EMQX retained-replay FAIL is reported, not hidden.
- Git-based commit probes (`git rev-parse HEAD`, `gsd_run check evaluation-scope`) are intentionally not used as evidence in this colocated jj repo — recorded under Deviations note 5.

---
*Phase: 01-live-sync-draw-once-mirrored-everywhere*
*Completed: 2026-12-20*
