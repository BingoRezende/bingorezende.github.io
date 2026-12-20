# Architecture Patterns

**Domain:** Real-time 1→N fan-out from a static PWA (bingo master → viewer phones)
**Researched:** 2026-12-17

## Recommended Architecture

```text
┌──────────────── Master phone ────────────────┐      ┌──────── Viewer phone(s) ────────┐
│ App.tsx (existing game state:                 │      │ ViewerView (new, read-only)     │
│   history[], draw/undo/reset)                  │      │   - renders current + history   │
│        │ every mutation                       │      │   - no controls                │
│        ▼                                       │      │        ▲                      │
│ sync/publisher.ts                                │      │        │ message              │
│   - full-state snapshot per draw                  │      │  sync/subscriber.ts           │
│   - publish retain:true, qos 0                    │      │   - mqtt.js subscribe, clean  │
│        │ wss://                                  │      │   - apply-if-newer (seq)      │
│        ▼                                          │      │   - visibility reconnect      │
│   broker list: HiveMQ → EMQX (failover)           │      │        ▲ wss://              │
└────────┼───────────────────────────────────────────┘      └────────┼──────────────────────┘
         │        MQTT topic: bingo/<roomId>/state                  │
         └──────────────── public broker (HiveMQ/EMQX) ────────────┘
                        ▲
           room id in QR → viewer URL ?room=<id>
```

**Single source of truth stays on the master.** Viewers never publish, never mutate. Sync is one-way broadcast of the *entire* game state on every change — not incremental events.

### Component Boundaries

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| `src/sync/protocol.ts` | `SyncState` type (`{seq, current, history[]}`), encode/decode, room-id generation (`crypto.getRandomValues`, ≥6 chars, URL-safe), broker list | pure module, no React |
| `src/sync/publisher.ts` | Owns master-side mqtt client; `publishState(state)` called from `App.tsx` draw/undo/reset effect; broker failover | mqtt.js, App.tsx |
| `src/sync/subscriber.ts` | Owns viewer-side mqtt client; exposes latest `SyncState` via subscription callback; visibility/reconnect handling | mqtt.js, ViewerView |
| `src/sync/useSyncRole.ts` (or URL check in `main.tsx`) | Decides role from `location.search` (`?room=...` → viewer mode) and mounts the right tree | App / ViewerView |
| `ViewerView` | Read-only render: hero current number, history strip, board, connection status pill | subscriber |
| `MasterQR` | Renders QR of viewer URL via `qrcode.react` | protocol.ts |

Keep transport modules framework-free (plain TS, callback-based). React glue lives in one small hook per side. This preserves the codebase's existing flat-module pattern (`themes.ts`, `jokes.ts` are the template: typed module + localStorage-free pure logic).

### Data Flow

1. Master draws → existing `history` state in `App.tsx` → effect `[history]` calls `publisher.publishState({seq: ++seq, current: last, history})`.
2. Broker fans out to all subscribers of `bingo/<roomId>/state` (QoS 0, retain on last message).
3. Viewer receives message → if `msg.seq > lastSeq` apply → setState → render. If `seq <= lastSeq`, drop (stale/duplicate).
4. Viewer reconnects (broker blip, phone unlock) → mqtt.js `resubscribe:true` re-subscribes; retained message delivers the **current full state immediately** — late joiners need no special "sync request" protocol.
5. Undo/reset are just new states with a new seq — same pipeline. Master owns seq; viewers never generate one.

## Patterns to Follow

### Pattern 1: Full-state snapshot messages, apply-if-newer

**What:** Every MQTT payload is the complete state: `{v:1, seq:<int>, current:<n|null>, history:<number[]>}`. Viewers apply only when `seq` increases.
**When:** Always — this is the core sync semantic.
**Why:** Clean-session MQTT queues nothing for offline clients; incremental deltas would permanently desync a viewer that missed a message. Full history at 75 draws is ≤ ~300 bytes of JSON — trivially small at 100 msg/s-class rates. Self-healing: any lost message is repaired by the next one.

```ts
// protocol.ts
export interface SyncState { v: 1; seq: number; current: number | null; history: number[] }
```

### Pattern 2: Retained message + heartbeat

**What:** Publish with `retain: true` (broker stores last snapshot for new subscribers) plus a low-frequency heartbeat republish (e.g. every 15–30 s while master is open) so retained state can't go stale on flaky public brokers.
**When:** Master side only.
**Why:** Retained messages give late-joining viewers instant state with zero protocol; heartbeat covers brokers that drop retained messages or restart (public brokers do restart).

### Pattern 3: Foreground-check reconnect on visibilitychange

**What:** On `visibilitychange` → `document.visibilityState === 'visible'`, if `!client.connected` call `client.reconnect()`. Also listen for mqtt.js `close`/`offline` events to drive a status pill.
**When:** Both sides; mandatory on viewers.
**Why:** iOS Safari kills WebSockets on background/screen-lock; the JS-visible socket state often lies until the keepalive timer fires (default 60 s = a minute of blind viewer). mqtt.js default `reconnectPeriod:1000` + `resubscribe:true` handles the mechanics, but the OS-driven kill needs the visibility trigger to be prompt. (MEDIUM confidence — community-documented behavior, not vendor-documented.)

### Pattern 4: Degrade, never block

**What:** Viewer keeps last-known state rendered while disconnected (status pill: "connected / reconnecting…"). Master plays the game identically whether or not the broker is reachable; publishing failures are swallowed (logged at most to console).
**When:** Always.
**Why:** The project constraint is graceful degradation when the broker is unreachable; a personal one-off event must not depend on free-broker uptime for the master to function.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Incremental event protocol (draw/undo/reset commands on the wire)

**What:** Publishing only the delta and having viewers mutate their local list.
**Why bad:** With clean sessions, any disconnect = permanent divergence; undo/reset ordering races; no self-healing.
**Instead:** Full-state snapshots + seq (Pattern 1).

### Anti-Pattern 2: `ws://` from an https page

**What:** Using `ws://broker.hivemq.com:8000/mqtt` from a browser.
**Why bad:** Mixed-content policy blocks non-TLS WebSockets from secure origins — silently fails in the viewer with a confusing error.
**Instead:** Always `wss://` endpoints (both HiveMQ 8884 and EMQX 8084 verified working). If a plain-`ws` LAN path is ever wanted, the app itself must be served over http — out of scope for v1.

### Anti-Pattern 3: Guessable / fixed topic names on public brokers

**What:** `bingo/game/state` or short numeric room ids.
**Why bad:** Public brokers are anonymous and shared worldwide — anyone can subscribe to your topic (state leak) or publish fake draws into it.
**Instead:** `bingo/<roomId>/state` with roomId from `crypto.getRandomValues` (≥6 chars, e.g. base32) — unguessable in practice; sufficient for a personal event where "security is not a top concern" but bystander privacy still matters.

### Anti-Pattern 4: WebRTC mesh for viewer fan-out

**Why bad:** Requires signaling between master and each viewer; no free serverless path; O(N) connections on the master phone.
**Instead:** The broker *is* the fan-out; N viewers cost N inbound subscriptions, master sends 1 message.

## Scalability Considerations

| Concern | At 5 viewers (real case) | At 50 | Notes |
|---------|--------------------------|-------|-------|
| Master publish rate | 1 msg/draw, ~300 B | same | fan-out is the broker's job; master never scales with N |
| Payload size | history ≤75 ints (~300 B) | same | full-state stays tiny; never send per-viewer data |
| Broker limits | trivial | trivial | public brokers throttle anonymous clients loosely; Supabase free tier verified at 200 conns/100 msg/s |
| Viewer join | retained msg → instant state | same | no join handshake needed |

This design does not change with scale within any realistic bingo event; no phase needs a different topology.

## Suggested Build Order

1. `protocol.ts` (types, room id, encode/decode) — pure, testable, no UI.
2. `publisher.ts` + wire into `App.tsx` draw/undo/reset effect + broker failover helper.
3. Master QR panel (`qrcode.react`) encoding `<origin>?room=<id>`.
4. `subscriber.ts` + `ViewerView` (read-only mode via `?room=` URL param) + status pill + visibility reconnect.
5. Hardening pass: retained+heartbeat, stale-seq drop, reconnect UX, bundle-size check / code-split viewer route.

## Sources

- Live broker probe (mqtt.js 5.18.0 ↔ HiveMQ/EMQX/mosquitto) — 2026-12-17 — HIGH
- mqtt.js 5.18.0 dist source (defaults: reconnectPeriod 1000, resubscribe true) — HIGH
- Supabase official realtime limits docs — 2026-12-17 — HIGH
- Mobile Safari WebSocket backgrounding behavior — community-documented — MEDIUM