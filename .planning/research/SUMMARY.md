# Research Summary: Bingo Caller — Multi-Phone Sync

**Domain:** Real-time 1→N fan-out from a static browser PWA, free transport
**Researched:** 2026-12-17
**Overall confidence:** HIGH (transport choice is live-verified, not theoretical)

## Executive Summary

The sync problem — one master phone broadcasting current number + history to read-only viewer phones — is solved by a plain MQTT broker as fan-out with **mqtt.js 5.x over `wss://`**. Two public brokers were live-probed from this machine with the real client library and both completed pub/sub roundtrips: HiveMQ (`wss://broker.hivemq.com:8884/mqtt`) and EMQX (`wss://broker.emqx.io:8084/mqtt`). test.mosquitto.org connected but was ~9s slow and is rejected. No accounts, no keys, no infra — matching the $0 constraint.

Supabase Realtime was compared and is viable (free tier verified at 200 concurrent connections, 100 msg/s — far beyond need), but it adds account/project/anon-key setup and the well-known free-tier project pausing after ~7 days inactivity is a silent failure mode for a one-off event. It stays as the documented fallback, not the primary.

WebRTC data channels are a dead end for browser→browser 1→N fan-out from a static PWA: they require signaling (SDP+ICE) with every viewer and there is no free serverless signaling path. Rejected.

The architecture that falls out is deliberately simple: master owns all state and publishes the **full state snapshot** (`{v, seq, current, history}`) on every draw with `retain: true` plus a heartbeat; viewers apply-if-newer by seq. Full-state messages make the system self-healing across mobile-browser WebSocket kills (iOS Safari backgrounds sockets), mqtt reconnects, and broker restarts — no delta protocol, no sync-request handshake. History is ≤75 ints (~300 bytes), so snapshots are effectively free.

## Key Findings

**Stack:** mqtt.js ^5.18.0 + public wss brokers (HiveMQ primary, EMQX failover) + qrcode.react ^4.2.0 — see STACK.md
**Architecture:** one-way full-state broadcast on topic `bingo/<random-room>/state`, retained + heartbeat, seq-guarded apply on viewers — see ARCHITECTURE.md
**Critical pitfall:** mobile browsers kill backgrounded WebSockets and JS often can't tell until keepalive fires (up to 60s blind) — visibilitychange-driven reconnect is mandatory, not optional

## Implications for Roadmap

1. **Sync core (protocol + transport)** — pure TS module: types, room-id gen, mqtt client factory w/ broker failover. No UI risk; unblocks everything.
   - Avoids: Anti-Pattern 3 (guessable topics) by generating unguessable room ids from day one.
2. **Master broadcast + QR join** — publish retained snapshots from existing draw/undo/reset effect; QR panel encoding `<origin>?room=<id>`.
   - Addresses: master state ownership, QR-code join.
3. **Viewer mode** — `?room=` URL param switches to read-only tree; subscriber with seq-guard, status pill, visibility reconnect.
   - Addresses: viewer view; Pitfall: iOS backgrounding.
4. **Hardening / degrade** — heartbeat, stale-drop, reconnect UX, bundle-size check, code-split viewer route.
   - Avoids: mixed-content `ws://` trap, public-broker downtime surprises.

**Phase ordering rationale:** protocol first (pure, testable, zero UI), master before viewer (master defines the wire), hardening last once real phones exercise it.

**Research flags:** Phase with viewer mode needs on-device testing on the actual target phones (iOS Safari vs Android Chrome backgrounding differs) — desk research can't settle it; MEDIUM confidence on the visibility-reconnect pattern.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | versions from npm registry; brokers live-probed with the actual library today |
| Architecture | HIGH | follows directly from verified transport + MQTT clean-session semantics |
| Pitfalls | MEDIUM-HIGH | mobile lifecycle claims are community-documented, need device verification |
| Features | HIGH | scope is fixed by PROJECT.md; sync semantics are settled |

## Gaps to Address

- Real-device matrix test (iOS Safari screen-lock behavior, Android Chrome Doze) during the viewer phase.
- Public broker uptime on event day — keep Supabase fallback plan documented but unbuilt.
- Bundle size impact of mqtt.js on the existing PWA precache — measure in first build.