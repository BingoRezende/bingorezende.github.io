# Technology Stack

**Project:** Bingo Caller — multi-phone sync milestone
**Researched:** 2026-12-17
**Mode:** Ecosystem (1 broadcaster → N read-only viewers, free transport)

## Recommended Stack

### Transport: MQTT-over-WebSocket, public brokers — DECIDED

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `mqtt` (mqtt.js) | ^5.18.0 (verified on npm registry 2026-12-17) | MQTT client over WebSocket in browser | The standard browser MQTT client; ships a dedicated browser bundle (`package.json` browser field → `dist/mqtt.js`), built-in auto-reconnect (`reconnectPeriod` default 1000ms w/ backoff) and `resubscribe: true` default — exactly the lifecycle a mobile viewer needs. Works today with zero broker setup. |
| HiveMQ public broker | `wss://broker.hivemq.com:8884/mqtt` | Primary broker | **Live-verified from this machine 2026-12-17** (pub/sub roundtrip OK, ~1.6s incl. TLS). Public, no account, no key, well-known uptime for a free service. wss endpoint required (see mixed-content pitfall). |
| EMQX public broker | `wss://broker.emqx.io:8084/mqtt` | Fallback broker | **Live-verified 2026-12-17** (roundtrip OK, ~2.0s). Hardcode as failover; if primary won't connect within ~8s, switch. Two independent orgs = not a single point of failure. |
| `qrcode.react` | ^4.2.0 (verified on npm registry) | Render room-id QR on master | Tiny React QR component; renders to canvas/svg, no heavy deps. (Alternative `qrcode` 1.5.4 for imperative canvas — either works.) |

**Rejected: test.mosquitto.org** — live probe connected but took ~9s to CONNACK from this network; acceptable only as a last resort. It's a community test service with no uptime promise.

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| none else | — | — | Everything else (state, QR, transport lifecycle) is small enough to hand-roll against mqtt.js. Do not add a state library (zustand/redux) for this — the existing `App.tsx` hook pattern is fine. |

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Transport | MQTT public brokers | Supabase Realtime (free) | Free tier is generous (verified against official docs 2026-12-17: 200 concurrent conns, 100 msg/s, 256 KB broadcast payload — far beyond a table's needs) **but** it requires an account + project + anon key, and **free Supabase projects pause after ~7 days of inactivity** — a paused project silently breaks viewer join for a one-off event. MQTT needs zero accounts. Keep Supabase as the documented fallback if public brokers are down on the day. |
| Transport | MQTT | WebRTC data channels | **Dead end for 1→N from a static PWA.** Requires signaling (SDP + ICE exchange) between master and every viewer; there is no free serverless signaling path — a QR code can carry one peer's offer but not N peers' candidate exchange. O(N) connections on the master phone, plus mobile Safari ICE/NAT quirks. Rejected. |
| Transport | MQTT | PeerJS free cloud | Cloud-hosted WebRTC signaling exists, but room/multicast semantics are awkward (peer IDs are assigned dynamically), reliability of the free cloud server is unknown, and it adds a dependency for no gain over plain MQTT. Rejected. |
| Transport | MQTT | Self-hosted LAN broker | Out of scope for v1 per PROJECT.md; also, an https-hosted app cannot open `ws://` to a LAN broker (mixed content), so a "local first" plan would force a second non-TLS build path. Public wss works identically on and off LAN. |

## Version Facts (verified 2026-12-17, not from memory)

- `mqtt@5.18.0` — npm registry latest; browser bundle confirmed in package `browser` field; defaults confirmed in `dist/mqtt.esm.js` source: `reconnectPeriod:1e3`, `resubscribe:!0`.
- `@supabase/supabase-js@2.120.1` — npm registry latest (only relevant if Supabase fallback is chosen).
- `qrcode.react@4.2.0` — npm registry latest.
- Live broker probe results (mqtt.js 5.18.0, node 24, this network):
  - `wss://broker.hivemq.com:8884/mqtt` — OK, roundtrip 1595 ms
  - `ws://broker.hivemq.com:8000/mqtt` — OK, 1143 ms
  - `wss://broker.emqx.io:8084/mqtt` — OK, 1955 ms
  - `ws://broker.emqx.io:8083/mqtt` — OK, 1157 ms
  - `wss://test.mosquitto.org:8081` — connected but 9085 ms to CONNACK (rejected)

## Installation

```bash
# Runtime
pnpm add mqtt@^5.18.0 qrcode.react@^4.2.0

# Dev dependencies
# none
```

Bundle note: mqtt.js browser bundle is sizable (~100 KB gz ballpark, MEDIUM confidence — measure after first build). Code-split the viewer route so the master/caller path stays lean if bundle size hurts the existing PWA precache.

## Sources

- npm registry queries (mqtt, @supabase/supabase-js, qrcode.react, qrcode) — 2026-12-17 — HIGH
- Live MQTT probe script run against all candidate brokers — 2026-12-17 — HIGH
- Supabase official docs `guides/realtime/limits` (fetched .md) — 2026-12-17 — HIGH