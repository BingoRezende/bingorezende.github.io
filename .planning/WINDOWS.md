---
schema_version: 1
open_count: 2
waived_count: 0
fixed_count: 0
total_count: 2
last_updated: 2026-12-20T03:12:22.078Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | deviation | .planning/phases/01-live-sync-draw-once-mirrored-everywhere/deferred-items.md |  | EMQX public broker no longer delivers retained messages to fresh subscribers (probed 2026-12-19); JOIN-02 depends on the HiveMQ default | open |  | 2026-12-20T02:10:20.006Z |  |
| 2 | 01 | deviation | src/main.tsx |  | Plan 01-02 added a new per-device localStorage key bingo-mode: the plan requires viewer resume with no ?room= but specified no route discriminator, and bingo-room is written by the master too | open |  | 2026-12-20T03:12:22.078Z |  |

````json
[
  {
    "id": 1,
    "kind": "deviation",
    "phase": "01",
    "file": ".planning/phases/01-live-sync-draw-once-mirrored-everywhere/deferred-items.md",
    "line": null,
    "description": "EMQX public broker no longer delivers retained messages to fresh subscribers (probed 2026-12-19); JOIN-02 depends on the HiveMQ default",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-20T02:10:20.006Z",
    "resolved_at": null,
    "milestone": null
  },
  {
    "id": 2,
    "kind": "deviation",
    "phase": "01",
    "file": "src/main.tsx",
    "line": null,
    "description": "Plan 01-02 added a new per-device localStorage key bingo-mode: the plan requires viewer resume with no ?room= but specified no route discriminator, and bingo-room is written by the master too",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-12-20T03:12:22.078Z",
    "resolved_at": null,
    "milestone": null
  }
]
````
