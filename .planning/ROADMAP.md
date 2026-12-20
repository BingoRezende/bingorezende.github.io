# Roadmap: Bingo Caller

## Overview

The caller app already works offline on one phone. v1 adds multi-phone sync: the master phone broadcasts full-state snapshots over free public MQTT brokers (HiveMQ primary, EMQX failover), companion phones join by scanning a QR code and become read-only displays of the current number and draw history. Two vertical phases: first the end-to-end happy path (draw on master → mirrored on every viewer), then resilience so a flaky network or broker never shows a viewer the wrong thing.

## Phases

- [ ] **Phase 1: Live Sync — Draw Once, Mirrored Everywhere** - End-to-end happy path: master publishes retained state on every draw/undo/reset; viewers join via QR and mirror current number + history
- [ ] **Phase 2: Trustworthy at the Table** - Viewers survive broker drops, mobile backgrounding, and broker failover without ever lying about freshness

## Phase Details

### Phase 1: Live Sync — Draw Once, Mirrored Everywhere
**Mode:** mvp
**Goal**: A companion phone scanning the master's QR code instantly mirrors the live game — current number and full history — and updates within a beat of every draw, undo, and reset
**Depends on**: Nothing (first phase)
**Requirements**: SYNC-01, SYNC-02, SYNC-03, JOIN-01, JOIN-02, VIEWER-01
**Success Criteria** (what must be TRUE):
  1. Master shows a QR code encoding a viewer URL with an unguessable random room id; scanning it opens the viewer on that phone
  2. A viewer joining mid-game sees the current number and history immediately (retained message — no handshake, no waiting)
  3. Every draw, undo, and reset on the master updates all joined viewers within ~1-2 seconds, with no action needed on the viewer
  4. Viewer screens are large, high-contrast, and readable at distance (letter + number hero + history strip) with no controls of any kind
  5. Viewer phones never publish game state — presence-only publishing is authorized (D-06); the wire carries only master→viewer game traffic for the room topic
**Plans:** 3 plans

Plans:
- [x] 01-01-PLAN.md — Tracer: end-to-end draw→mirror (room id, broker resolution, retained snapshot wire, seq-guarded viewer, route branch) + headless smoke harness
- [x] 01-02-PLAN.md — Join: QR join sheet (QRCodeSVG + typeable room-word fallback), master broker settings sheet (D-08), viewer storage-resume
- [ ] 01-03-PLAN.md — Master awareness: BINGO end-to-end (D-05), viewer-count estimate via presence (D-06/D-10), honest status pills + phase gate
**UI hint**: yes

### Phase 2: Trustworthy at the Table
**Mode:** mvp
**Goal**: A viewer display is honest about its freshness under real event conditions — flaky WiFi, phone backgrounding, broker downtime — and self-heals without user intervention
**Depends on**: Phase 1
**Requirements**: RES-01, RES-02, VIEWER-02
**Success Criteria** (what must be TRUE):
  1. When the broker connection drops, the viewer shows a visible "reconnecting" status pill and keeps the last known number/history on screen (never blank, never silently stale-as-live)
  2. The viewer reconnects automatically with backoff and resumes live updates on its own after the network returns; returning to a backgrounded/locked phone triggers an immediate reconnect check (visibilitychange)
  3. If HiveMQ fails to connect, the viewer transparently falls back to EMQX and continues receiving snapshots
  4. After sleep, reconnect, or broker restart, a viewer that received a stale/regressed snapshot recovers to the correct state via the seq guard (no frozen or duplicated numbers)
  5. Verified on at least one iOS Safari and one Android Chrome device: screen-lock → unlock leaves the viewer correct and live
**Plans**: TBD
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Live Sync — Draw Once, Mirrored Everywhere | 0/TBD | Not started | - |
| 2. Trustworthy at the Table | 0/TBD | Not started | - |