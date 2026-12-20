# Feature Landscape

**Domain:** Multi-phone sync for a personal bingo caller
**Researched:** 2026-12-17
**Note:** Scope is fixed by PROJECT.md; this maps what sync implies, not new product ideas.

## Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Viewer shows current number within ~1s of draw | Core value prop ("instantly readable") | Low | MQTT delivers in ms; UI update is a setState |
| Viewer shows full history | Matches master's history strip | Low | Full-state snapshot carries it |
| QR join with room id | Zero-typing join for elders | Low | qrcode.react; URL `?room=<id>` |
| Viewer is strictly read-only | Prevents divergent games | Low | Viewer never publishes; ignore/omit publish code path |
| Graceful "reconnecting" state on viewer | Users must know when display is stale | Low | mqtt.js connection events → status pill |
| Reset propagates | New game must clear viewers | Low | Just another snapshot (history: []) |

## Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Automatic broker failover (HiveMQ→EMQX) | Survives one broker's bad day without user action | Low | Hardcoded list + connect-timeout switch |
| Instant late-join via retained message | Phone joining mid-game sees current state with no handshake | Low | retain:true on master publish |
| Undo propagation for free | Falls out of snapshot design | Trivial | Nothing to build beyond undo existing |

## Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Viewer-initiated draws / multi-master | PROJECT.md out of scope; breaks single-source-of-truth simplicity | Single master only |
| Auth / accounts | Out of scope, adds friction | Anonymous public broker + unguessable room id |
| End-to-end encryption of payloads | Content is bingo numbers; security explicitly not a concern | Rely on wss transport secrecy + random room id |
| Persistent game archive across events | One-off use | localStorage per-device as today |
| Sound/TTS announcements | Out of scope per PROJECT.md | Visual only |

## Feature Dependencies

```
protocol.ts (types, room id) → publisher → QR panel → viewer subscriber → ViewerView
broker failover → any live sync feature
```

## MVP Recommendation

Prioritize: full-state snapshot sync (table stakes core), QR join, viewer read-only view with status pill.
Defer: nothing else is needed; broker failover is cheap enough to include in the same phase.