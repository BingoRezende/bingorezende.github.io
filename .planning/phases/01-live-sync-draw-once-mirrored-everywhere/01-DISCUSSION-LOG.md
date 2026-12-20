# Discussion Log — Phase 01: Live Sync

**Date:** 2026-12-17
**Mode:** default (interactive)

## Areas discussed

### Room lifecycle
- Options: stable per phone vs random per game; game-over screen for viewers
- **Decision:** random pt-BR word as room id, stable per master phone (same QR every night). Word also shown as small text on master as typeable fallback. No game-over screen in Phase 1 (Phase 2 resilience covers end-of-game states).

### Viewer screen content
- Options: big letter + strip vs full board; theme follow-master vs local choice
- **Decision:** big letter + number plus history strip, no controls. Theme chosen locally per viewer device, not synced.

### Master awareness
- Options: viewer count + sync status or nothing; reset broadcast semantics
- **Decision:** master shows connected viewer count and sync status (presence derived from broker, not our server). Master localStorage history remains the source of truth; every mutation publishes a full-state snapshot.

### BINGO display
- Options: cleared by next draw / toggle off on viewer / both
- **Decision:** cleared by the master's next draw (or reset). No viewer-side toggle.

### Join friction
- Options: QR only vs QR + typed code
- **Decision:** QR primary, random word visible as text fallback.

## Claude's discretion
mqtt.js options, topic layout, presence mechanism, viewer route detection, viewer bundle size.

## Deferred
Wake-lock, sound/TTS, Phase 2 resilience work, multi-master.
