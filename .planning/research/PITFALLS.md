# Domain Pitfalls

**Domain:** Real-time fan-out PWA over public MQTT / mobile browsers
**Researched:** 2026-12-17

## Critical Pitfalls

### Pitfall 1: Mobile browsers silently kill backgrounded WebSockets
**What goes wrong:** iOS Safari terminates the WebSocket when the viewer's screen locks or the tab backgrounds; on resume the socket may appear open in JS until the MQTT keepalive fires (default 60 s) — viewer shows a stale number for up to a minute, or forever if the OS never triggers a write.
**Why it happens:** OS-level socket reaping on screen lock/app background; WebSocket "open" state is client-side optimism until a ping/pong fails.
**Consequences:** Viewer phones drift out of sync exactly when the game matters; users blame the app.
**Prevention:** `visibilitychange` → visible ⇒ if `!client.connected`, `client.reconnect()` immediately; mqtt.js `resubscribe: true` re-subscribes; retained message restores full state instantly.
**Detection:** "reconnecting" pill stuck on while phone is foregrounded; history missing recent draws on one phone only.

### Pitfall 2: Clean-session MQTT queues nothing for offline viewers
**What goes wrong:** If sync were incremental (delta draws), a viewer that disconnects mid-game is permanently missing numbers.
**Why it happens:** MQTT clean sessions (default in mqtt.js) don't persist a queue for the client; QoS doesn't save you across reconnects.
**Consequences:** Silent divergence between master and viewers; undo/reset make it worse.
**Prevention:** Publish full-state snapshots with monotonic `seq`; viewers apply-if-newer. Every message repairs all prior loss. (This is why ARCHITECTURE.md mandates snapshots over deltas.)
**Detection:** Two phones showing different history lengths.

### Pitfall 3: `ws://` from an https-hosted page (mixed content)
**What goes wrong:** Viewer fails to connect with an opaque browser console error.
**Why it happens:** Browsers block non-TLS WebSockets from secure origins.
**Prevention:** Always use `wss://` broker URLs (HiveMQ :8884 and EMQX :8084 both verified). Never plan a "LAN ws://" shortcut unless the app itself is served over plain http.
**Detection:** Connection works on localhost dev but fails in the deployed viewer.

### Pitfall 4: Shared public-broker namespace
**What goes wrong:** Guessable topic (`bingo/game/state`) lets strangers subscribe (read your game) or publish (inject fake draws into viewers).
**Why it happens:** Public brokers are anonymous by design.
**Prevention:** Room id from `crypto.getRandomValues`, ≥6 URL-safe chars, embedded in topic `bingo/<roomId>/state`. Acceptable residual risk for a personal event; the master is never corrupted (it owns its state) — only viewers could be spoofed, and a refresh/rescan fixes it.
**Detection:** Unexpected draws on a viewer; state visible to others.

## Moderate Pitfalls

### Pitfall 5: Free Supabase projects pause after ~7 days inactivity
**What goes wrong:** If Supabase is chosen as fallback and the project sits idle for a week, viewer join fails silently until the project is woken in the dashboard.
**Prevention:** Keep Supabase as documented fallback only; if used, hit the project (any request) shortly before the event.

### Pitfall 6: Public broker downtime on event day
**What goes wrong:** Free brokers have no SLA; one may be down or throttling during the game.
**Prevention:** Hardcoded broker list with failover (HiveMQ → EMQX); master keeps playing locally regardless; viewers keep last state. Failover must be automatic on first-connect timeout (~8 s), not manual.

### Pitfall 7: mqtt.js bundle bloat in the PWA precache
**What goes wrong:** mqtt.js browser bundle (~100 KB gz, MEDIUM confidence) inflates the Workbox precache for the master app; slow first load on old phones.
**Prevention:** Measure after first build; code-split the viewer route (dynamic import of sync modules) if precache size hurts; Vite tree-shakes most of mqtt's Node paths already via the `browser` field.

## Minor Pitfalls

### Pitfall 8: Duplicate/stale messages applied out of order
**Prevention:** seq guard (`apply only if seq > lastSeq`) — one line, removes the whole class.

### Pitfall 9: Retained messages going stale on broker restart
**Prevention:** heartbeat republish (15–30 s) while master is open.

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Viewer mode | iOS backgrounding (P1) | visibilitychange reconnect + on-device test matrix |
| Transport wiring | mixed content (P3) | wss-only broker list |
| Room ids | namespace collision/spoof (P4) | random ≥6-char ids |
| First build | bundle size (P7) | measure precache, split viewer route |

## Sources

- Live broker probe, this machine, 2026-12-17 — HIGH
- mqtt.js 5.18.0 dist source defaults — HIGH
- Supabase official docs (free-tier limits) — HIGH
- Mobile browser WebSocket lifecycle — community consensus — MEDIUM