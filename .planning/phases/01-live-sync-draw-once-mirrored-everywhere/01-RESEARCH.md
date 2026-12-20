# Phase 01: Live Sync — Draw Once, Mirrored Everywhere — Research

**Researched:** 2026-12-18
**Domain:** MQTT-over-WebSocket fan-out from a static Vite PWA (mqtt.js 5.x in the browser), retained-message join, QR join, shared public broker isolation
**Confidence:** HIGH on transport/wire behaviour (live-probed against both default brokers from this machine this session); MEDIUM on browser-only and mobile-lifecycle claims that cannot be probed headlessly here

<user_constraints>
## User Constraints (from 01-CONTEXT.md)

### Locked Decisions

### Room identity
- **D-01:** Room id is a random Portuguese (pt-BR) word, stable per master phone — same word every game night, so the same QR keeps working. — **Reversibility:** reversible — room id is only a topic suffix; changing the scheme later breaks in-flight sessions, nothing persisted beyond localStorage.
- **D-02:** Join is QR-only as the primary path, but the random word is also shown as small text on the master so a phone with a bad camera can type it. No account, no server. — **Reversibility:** reversible

### Viewer screen
- **D-03:** Viewer shows a big letter + number (same readability priority as the master hero card) plus the history strip. No controls at all. — **Reversibility:** reversible
- **D-04:** Viewer theme is chosen locally on each viewer phone and stored per device; it is NOT synced from the master. Each elder picks their own contrast. — **Reversibility:** reversible
- **D-05:** BINGO display: when the master presses the bingo button (someone at the table shouted), viewers show BINGO; it is cleared by the master's next draw (or reset), not by a toggle on the viewer. — **Reversibility:** reversible

### Master awareness
- **D-06:** Master shows connected viewer count and sync status. Viewer presence is derived from the broker (retained/LWT or a presence topic), not from a server of ours. — **Reversibility:** reversible
- **D-07:** Master keeps using its existing localStorage history as the source of truth; every draw/undo/reset publishes a full-state snapshot `{v, seq, current, history}`. Viewers apply only if `seq` is newer. — **Reversibility:** one-way — the seq-guarded full-snapshot contract is what every viewer depends on; changing it later requires a coordinated viewer update.

### Broker configuration (boss, 2026-12-18, mid-planning)
- **D-08:** MQTT brokers are NOT hardcoded. HiveMQ and EMQX are the two *defaults*; the user must be able to point at any broker server. The configuration surface is a **master-only settings sheet** (a new header icon button alongside the existing Jokes and Theme controls), persisted per master device. Viewers have no broker control — they follow whatever the master's QR encodes. — **Reversibility:** reversible — the sheet writes a `bingo-broker` localStorage key; removing it later leaves the default path untouched.
- **D-09:** A viewer pointed at a different broker than the master is **silently allowed**. The room simply has no viewers. No error state is designed in Phase 1. — **Reversibility:** reversible

### UI-SPEC decisions (boss, 2026-12-18)
- **D-10:** Connected viewer count is labelled an **estimate**, not a fact. The broker-derived count can be wrong in both directions (a phone that left cleanly still counts; a dropped phone is undercounted). Copy says so. No presence-protocol work is pulled forward from Phase 2. — **Reversibility:** reversible
- **D-11:** Jokes/frases (`src/jokes.ts`) stay **out of the viewer** for Phase 1. The viewer is a pure read-only display. — **Reversibility:** reversible
- **D-12:** No component library is introduced. Phase 01 extends the existing hand-authored 18-theme CSS-custom-property system rather than adding Tailwind/shadcn. Status is conveyed by shape + text, never hue alone. — **Reversibility:** reversible
- **D-13:** The UI-consideration probe's 48 state cells are resolved by accepting the researcher's own `## UI Considerations` resolutions (9 explicit, 4 backstop); the remaining cells become explicit planner assumptions rather than individually-reviewed rows. — **Reversibility:** reversible

### Claude's discretion
- mqtt.js client options (clean session, QoS, reconnect backoff), topic naming under `bingo/<room>/`, presence mechanism details, bundle-size handling for the viewer build, and how the viewer route is detected (query param) are implementation details — planner/researcher decide.

### Deferred Ideas (OUT OF SCOPE)
- Wake-lock / keep-screen-on (v2, VWR-01)
- Sound / TTS announcements (v2, VWR-02)
- Reconnect UX polish, broker failover, real-device verification (Phase 2)
- Multi-master or viewer-initiated draws (out of scope per PROJECT.md)
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (verbatim, REQUIREMENTS.md) | Research Support |
|----|------------------------------------------|------------------|
| SYNC-01 | "Master publishes a full-state snapshot `{v, seq, current, history}` on every draw/undo/reset to topic `bingo/<room>/state` (retained + heartbeat)" | Live-probed: retained delivery to a fresh clean-session subscriber works 6/6 on both default brokers (P1). `seq` must be a master-local monotonic integer, not a counter that resets on reload (Pitfall 5). Topic needs a per-install entropy segment (Pitfall 1). Heartbeat is optional-but-cheap; retained alone already satisfies JOIN-02. |
| SYNC-02 | "Viewer applies a snapshot only when its `seq` is newer than the last applied one (self-heals after sleep, reconnect, broker restart)" | One-line guard `payload.seq > lastSeq` in a ref; validated on arrival per CONVENTIONS. Verified the wire carries exactly this shape in 257 bytes for a full 75-number history (P2). |
| SYNC-03 | "Viewer is strictly read-only — it never publishes" | **Cannot be enforced on the wire.** Probed: an anonymous viewer client can publish and can wildcard-subscribe on both default brokers. SYNC-03 is code discipline + review only. It also conflicts with any viewer-published presence topic (Pitfall 2, Open Question 2). |
| JOIN-01 | "Master shows a QR code encoding the viewer URL with an unguessable random room id" | `qrcode.react` 4.2.0 `QRCodeSVG`, 9,476 bytes gzip. Defaults verified from the shipped `.d.ts`: `level` `'L'`, `boostLevel` true, `marginSize` 0, `size` 128. Room id needs entropy (Pitfall 1). PWA `start_url: "/"` drops the query param on install (Pitfall 3). |
| JOIN-02 | "A viewer joining mid-game sees the current state immediately (retained message, no handshake)" | **Live-verified 6/6** (3 trials × 2 brokers): a brand-new `clean: true` subscriber that subscribes to a topic with a stored retained message receives it with no publish, no handshake. |
| VIEWER-01 | "Viewer displays the current letter + number large and high-contrast, plus the draw history" | Reuses `.hero` / `.history-pill` classes that already exist in `src/index.css`; zero new hues (UI-SPEC D-12). Human visual check only — no automated gate exists. |
</phase_requirements>

## Summary

The transport question is settled and I re-verified it rather than inheriting it: mqtt.js 5.18.0 connects from Node over `wss://broker.hivemq.com:8884/mqtt` and `wss://broker.emqx.io:8084/mqtt`, and on both brokers a **fresh clean-session subscriber receives a stored retained message immediately** — the exact mechanism JOIN-02 depends on — 6 out of 6 trials. Retained delivery, LWT delivery on abrupt close, and single-level (`+`) wildcard subscription under a prefix all work anonymously on both brokers. The alternative ports do not: `8883`, `8083` and `443` all failed from this network.

The phase's real risk is not MQTT — it is that **the room word provides no isolation whatsoever on a shared public broker**, and D-08 makes the broker user-configurable. I proved this rather than reasoning about it: an anonymous client subscribing to `bingo/#` on HiveMQ's public broker received **153 messages in 4 seconds from a third party's live games** (`bingo/kayg9d/b/…`, `bingo/xnedvy/b/…`). The `bingo/` prefix specified in SYNC-01 is *already occupied by someone else's app*. Both brokers reject a bare `#` subscribe ("Subscribe error: Unspecified error") but happily accept any prefixed wildcard, so the ACL blocks only root-level snooping, not prefix-level snooping. Topic namespacing cannot create secrecy on a public broker — it can only make *accidental* collision vanishingly unlikely. That distinction must be stated in the plan rather than assumed away, and the mitigation (a per-install entropy segment folded into the room id) needs a boss decision because it changes the typeable fallback that D-02 promises.

Three further evidence-backed contradictions with the approved documents need decisions before planning closes: the UI-SPEC's custom-broker placeholder `wss://your-broker.example.com:8084` encodes exactly the URL shape that **fails** to connect (the WebSocket path is load-bearing — `/mqtt` works, `/`, empty path, `/foo` and `/mqttws` all time out on both defaults); D-05's BINGO state has no field in D-07's locked snapshot contract; and D-06's viewer count is unreachable without viewer-published presence topics, which SYNC-03 forbids and D-10 explicitly declines to pull forward.

**Primary recommendation:** ship Phase 1 as retained full-snapshot broadcast with a seq-guarded viewer, a per-install entropy-bearing room id, a `wss://host:port/mqtt` broker override that validates scheme+path, QR via `qrcode.react`, and **no viewer count in Phase 1** (master shows only its own connection status) — deferring presence to Phase 2 keeps SYNC-03 literally true and honours D-10.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Game state ownership (draw/undo/reset) | Browser / Client (`src/App.tsx`) | — | Already true today: `history` is React state in `App.tsx`, mirrored to `bingo-history`. The master remains the single source of truth; there is no server tier in this project. |
| Snapshot encoding + publish | Browser / Client (new `src/sync.ts` domain module) | — | Pure module per `src/jokes.ts` / `src/themes.ts` convention: named exports, no component, explicit return annotations. |
| Broker URL resolution + validation | Browser / Client (new `src/brokers.ts` domain module) | — | `bingo-broker` localStorage key, `load*`/`save*` pair, validated on read — identical shape to `loadThemeId()` at `src/themes.ts:273-276`. |
| Room id generation + normalisation | Browser / Client (new `src/room.ts` domain module) | — | Must sanitise MQTT wildcard characters and diacritics (probed: `+`/`#` in a topic silently break delivery). |
| Viewer render tree | Browser / Client (new `src/ViewerApp.tsx`, default export) | — | Matches `JokesPage.tsx` pattern; reuses `.hero` / `.history-pill` CSS classes. |
| Route selection (master vs viewer) | Browser / Client (`src/main.tsx`) | — | Query-param branch at the entry point is the only place that should read `location.search`; keeps `App.tsx` free of routing. |
| Fan-out, retained store, presence, ACL | **External broker (not our code)** | — | The broker owns retention and delivery. Nothing in this repo can enforce SYNC-03 or isolate rooms; the plan must not claim otherwise. |
| QR generation | Browser / Client (`qrcode.react`) | — | Renders as SVG in React; no canvas, no server, no network. |
| History/theme persistence | Browser / Client (localStorage) | — | Unchanged from today. Viewer stores theme only (D-04); viewer does **not** write `bingo-history` (Pitfall 4). |
| Freshness honesty (stale-as-live) | Browser / Client | — | Phase 1 owns only that the label is honest (UI-SPEC: hollow dot + "NOT LIVE"); Phase 2 owns recovery. |
| Testing / verification gate | Build tooling (`tsc -b`) + human | — | No test framework exists. See `## Validation Architecture`. |

## Project Constraints (from CLAUDE.md)

`.claude/CLAUDE.md` exists in this repo and is the generated aggregation of PROJECT.md + codebase docs. It adds no directive the codebase docs do not already carry. Directives that bind this phase, treated with the same authority as locked decisions:

- **Never add `any`, never disable `strict`, never add `console.log`** (`## Conventions → Adding New Code — Prescriptive Rules`).
- **Never throw.** Boundary reads are wrapped in `try { … } catch { return <safe default> }` with the catch binding omitted.
- **Every persisted read validates shape *and* values** (`if (!Array.isArray(parsed)) return []`, `.filter((n): n is number => typeof n === "number" && n >= 1 && n <= 75)`).
- **No logging.** Diagnostics are user-visible state, not logs — this applies to MQTT errors too: surface them as the hollow-dot status pill, never as `console.error`.
- **No JSDoc/TSDoc.** One-line intent comments only, above non-obvious effects or timing constants.
- **New domain module = new `camelCase.ts`** exporting the type, a `DEFAULT_*` constant, and `load*`/`save*` helpers over a `bingo-`-prefixed key; **new component = `src/PascalCase.tsx`** with a default export and a local `type Props`.
- **Writes mirrored from state in a `useEffect` keyed on the value — never imperatively inside event handlers.**
- **No path aliases.** All imports relative.
- **Cost $0**, one-off personal event, accessibility first, viewers readable at distance by elders.
- **GSD workflow enforcement:** no direct repo edits outside a GSD workflow (this research file is written by the workflow itself).

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard | Verified |
|---------|---------|---------|--------------|----------|
| `mqtt` | 5.18.0 | MQTT 3.1.1/5 client over `wss://` in the browser | The only mature browser MQTT client with first-class retained messages, LWT, clean-session and automatic reconnect. Every claim in this document was probed with exactly this version. | `[VERIFIED: npm registry — 5.18.0, published 2026-12-15; 4.8M weekly downloads; repo git://github.com/mqttjs/MQTT.js.git]` |
| `qrcode.react` | 4.2.0 | Renders the join QR as an SVG React component | Zero-dependency React component; `QRCodeSVG` needs no canvas ref, no imperative draw, and satisfies `strict` out of the box. | `[VERIFIED: npm registry — 4.2.0, 17.2M weekly downloads, repo github.com/zpao/qrcode.react]` |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `mqtt` (devDependency, optional) | 5.18.0 | Headless smoke script that exercises SYNC-01/02/03 against a real broker with no browser | Only if the planner accepts a `scripts/` smoke harness (see `## Validation Architecture`). Adds no runtime weight — `tsconfig.json` includes only `"src"`. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `qrcode.react` | `qrcode` 1.5.4 (node-qrcode) | Measured identical weight in this probe (24,811 raw / 9,571 gzip vs 25,718 / 9,476). `qrcode` is imperative (canvas or SVG string) and would need a `useEffect` + ref; `qrcode.react` is declarative and matches the codebase's component style. **Recommend `qrcode.react`.** |
| `qrcode.react` | Hand-rolled QR in SVG | Rejected. QR encoding (Reed-Solomon, masking, format info) is exactly the kind of thing that looks trivial and is not. |
| `mqtt` | Raw `WebSocket` + hand-written MQTT packet codec | Rejected per `## Don't Hand-Roll`. Would save ~104 KB gzip and cost months. |
| `mqtt` | Supabase Realtime | Locked out of scope for v1 by PROJECT.md/STATE.md (documented-but-unbuilt fallback). Adds account + anon-key + free-tier pausing. |
| Any component library | Existing CSS variables | Locked by D-12. No Tailwind/shadcn in this phase. |

**Installation:**

```bash
pnpm add mqtt@5.18.0 qrcode.react@4.2.0
```

**Version verification (run this session, 2026-12-18):**

```
npm view mqtt version          -> 5.18.0   (time.modified 2026-12-15T09:00:30.943Z)
npm view qrcode.react version -> 4.2.0    (time.modified 2024-12-11T17:22:40.710Z)
```

## Package Legitimacy Audit

Ran the Package Legitimacy Gate: `gsd-tools query package-legitimacy check --ecosystem npm mqtt qrcode qrcode.react qrcode-generator` (gsd-core 1.20.1, identity `@opengsd/gsd-core`).

| Package | Registry | Age (this release) | Weekly downloads | Source repo | postinstall | Verdict | Disposition |
|---------|----------|--------------------|------------------|-------------|-------------|---------|-------------|
| `mqtt` | npm | 5.18.0 published 2026-12-15 (3 days) | 4,813,228 | git://github.com/mqttjs/MQTT.js.git | none | `[WARNING: flagged as suspicious — verify before using.]` (reason recorded by the seam: `too-new`) | **Approved with checkpoint.** The flag is release recency, not package youth or supply-chain signal; the package itself is long-established with 4.8M weekly downloads and a canonical repo. Planner adds one `checkpoint:human-verify` before install and pins the exact version. |
| `qrcode.react` | npm | 4.2.0 published 2024-12-11 (~1 yr) | 17,163,904 | github.com/zpao/qrcode.react | none | `OK` | Approved |
| `qrcode` | npm | 1.5.4 (2024-08-05) | 45,327,768 | github.com/soldair/node-qrcode | none | `OK` | Not installed (alternative only) |
| `qrcode-generator` | npm | 2.0.4 (2025-08-07) | 11,032,824 | github.com/kazuhikoarase/qrcode-generator | none | `OK` | Not installed (alternative only) |

**Packages removed due to `[SLOP]` verdict:** none.
**Packages flagged as suspicious `[SUS]`:** `mqtt` — reason `too-new` (release age only). Planner inserts a `checkpoint:human-verify` before the install step; no other package is gated.

**Bundle-weight measurement (this session, esbuild 0.28.2, `--minify --format=esm --platform=browser`):**

```
mqtt 5.18.0 alone            346,571 bytes raw   106,624 bytes gzip
qrcode.react 4.2.0 alone      25,718 bytes raw     9,476 bytes gzip
qrcode 1.5.4 alone            24,811 bytes raw     9,571 bytes gzip
current app bundle (dist/)   159,697 bytes raw    51,836 bytes gzip
```

mqtt.js ships `dist/mqtt.esm.js` as a **single 459,894-byte prebundled blob** (`"module": "./dist/mqtt.esm.js"` in its package.json), so bundler tree-shaking cannot shrink it — the ~104 KB gzip is the floor for any browser MQTT client. The projection is therefore: app JS roughly **3× today's raw / 3× today's gzip**. This is acceptable for a personal PWA precached by Workbox, but it must be measured in the first real `vite build` and recorded, not assumed.

## Architecture Patterns

### System Architecture Diagram

```text
 MASTER PHONE (existing src/App.tsx)                PUBLIC MQTT BROKER                VIEWER PHONE(S)
 ─────────────────────────────────                  ──────────────────────           ─────────────────────────
 hold-to-draw / undo / reset                        retained store per topic         ?room=<id> in URL
        │                                            (broker-owned, not ours)               │
        ▼                                                                                   ▼
 src/room.ts  ── normalise + entropy ──┐                                        src/ViewerApp.tsx (read-only tree)
 src/brokers.ts ─ resolve wss URL ─────┤                                                   │
                                        ▼                                                   ▼
 src/sync.ts ── build {v,seq,current,history}                       seq guard: apply iff payload.seq > lastSeq
        │            seq = max(Date.now(), last+1)                          │
        ▼                                                                   ▼
   publish(retain:true) ─────────────►  topic  ────────────────────────► retained delivered on SUBSCRIBE,
        │                               bingo/<ns>/<room>/state            no publish, no handshake  [P1: 6/6]
        │                                       ▲
        └── subscribe (same topic) ◄─────────────┘   master also listens back: broker-echo proves the wire is live

 D-08 broker override (master-only sheet) ──► bingo-broker localStorage ──► sync.ts uses it for BOTH
                                                                     publish and subscribe on the master
 D-09: viewer on a different broker ──► different topic tree ──► room simply has no viewers (no error UI in Phase 1)
```

The master subscribes to its own topic as well as publishing. That echo is the only honest "LIVE" signal available to the master in Phase 1 — it proves a round trip through the broker, which a successful `publish()` callback does not.

### Recommended Project Structure

```
src/
├── App.tsx           # existing master — gains publish effect + status readout (no routing logic)
├── ViewerApp.tsx     # NEW default export: read-only hero + history strip + hollow-dot status
├── main.tsx           # query-param branch: ?room= present -> <ViewerApp/>, else <App/>
├── sync.ts            # NEW domain module: Snapshot type, seq guard, mqtt client factory, publish/subscribe helpers
├── brokers.ts         # NEW domain module: DEFAULT_BROKERS, loadBroker/saveBroker, URL validation
├── room.ts            # NEW domain module: normaliseRoomWord(), makeRoomId(), loadRoomId/saveRoomId
├── themes.ts          # existing — unchanged; viewer reuses loadThemeId()/getTheme()
├── jokes.ts           # existing — unchanged, NOT imported by ViewerApp (D-11)
└── index.css          # existing — append new /* ---------- section ---------- */ banners only
scripts/
└── sync-smoke.mjs     # OPTIONAL headless broker smoke harness (see Validation Architecture)
```

### Pattern 1: Retained full-snapshot broadcast (SYNC-01)

**What:** every mutation publishes the whole game state with `retain: true`. No deltas, no handshake, no session state.
**Why:** retained is the mechanism that makes JOIN-02 free, and a full snapshot makes the viewer self-healing by construction.
**Verified client options (verbatim from the shipped type definitions, `/tmp/mqtt-probe/node_modules/mqtt/build/lib/client.d.ts:47-81`):**

```ts
    protocol?: MqttProtocol;
    reconnectPeriod?: number;
    reconnectOnConnackError?: boolean;
    connectTimeout?: number;
    resubscribe?: boolean;
    transformWsUrl?: (url: string, options: IClientOptions, client: MqttClient) => string;
    clientId?: string;
    protocolVersion?: IConnectPacket['protocolVersion'];
    protocolId?: IConnectPacket['protocolId'];
    clean?: boolean;
    keepalive?: number;
    username?: string;
    password?: Buffer | string;
    will?: IConnectPacket['will'];
```

And publish options (`client.d.ts:83-89`):

```ts
export interface IClientPublishOptions {
    qos?: QoS;
    retain?: boolean;
    dup?: boolean;
    properties?: IPublishPacket['properties'];
    cbStorePut?: StorePutCallback;
}
```

**Recommended client options for this app (Claude's discretion — decided):**

| Option | Value | Reason |
|--------|-------|--------|
| `clean` | `true` (both master and viewer) | Nothing depends on broker-side session state; the retained message is the state. Avoids queued-message replay after a long event. |
| `keepalive` | `30` (seconds) | Probed value; keeps NAT/WebSocket alive and bounds how long a silently-dead viewer would linger. mqtt.js's own default was not probed — set it explicitly rather than inherit. |
| `connectTimeout` | `8000` | Probed: connection establishment took 1.1–2.1 s on the defaults; 8 s leaves headroom on hotel WiFi without hanging the UI forever. |
| `reconnectPeriod` | `0` in Phase 1 | **Deliberate.** Phase 2 owns reconnect/backoff (RES-01). A silent non-reconnecting client is honest; a thrashing one is not. Phase 1's status pill reflects the real connection state. |
| `protocolVersion` | `4` (MQTT 3.1.1) | Probed: both brokers accept v4 and v5, but v4 is what every public broker documents and what retained/LWT semantics are most predictable under. |
| `clientId` | random per session | **Hard rule.** Probed: a second client with the same clientId causes the first to emit `close` (eviction). Two phones sharing a stored clientId would evict each other in a loop. |
| publish `qos` | `0` | Snapshot is redundant by design (retained + full state + heartbeat). QoS 1 doubles wire bytes for no user-visible gain at this size. |
| publish `retain` | `true` | The whole JOIN-02 story. |

### Pattern 2: seq-guarded apply (SYNC-02)

**What:** the viewer keeps the last applied `seq` in a `useRef` and drops anything not strictly newer.
**Example:**

```ts
// src/sync.ts — viewer side. Matches CONVENTIONS: validate shape AND values, never throw.
export type Snapshot = { v: number; seq: number; current: number; history: number[] };

export function parseSnapshot(raw: string): Snapshot | null {
  try {
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    if (typeof p.seq !== "number" || typeof p.current !== "number") return null;
    const history = Array.isArray(p.history)
      ? p.history.filter((n: unknown): n is number => typeof n === "number" && n >= 1 && n <= 75)
      : [];
    return { v: 1, seq: p.seq, current: p.current, history };
  } catch {
    return null;
  }
}
```

**The `seq` must be monotonic across master reloads.** A counter that starts at 0 on every page load makes every viewer freeze after the master is refreshed, because `0 > lastSeq` is false forever. Recommended one-liner on the master:

```ts
// seq is wall-clock-ish but strictly increasing: survives reload, immune to same-millisecond ties.
const nextSeq = Math.max(Date.now(), lastSeqRef.current + 1);
```

### Pattern 3: MQTT-safe room id (research question 5)

**What:** the typeable room id is normalised so it can never accidentally be an MQTT filter, and carries per-install entropy.
**Probed on EMQX public broker (`probe13`, 2026-12-18) — literal topic round trip:**

```
topic "bingo/ação/state"      -> received  (non-ASCII works)
topic "bingo/with space/state" -> received  (spaces work, but are hostile in a URL)
topic "bingo/a+b/state"       -> NO-MSG    ('+' is a wildcard — the literal subscribe never matches)
topic "bingo/a#b/state"       -> NO-MSG    ('#' is a wildcard — same)
topic "bingo/a$b/state"       -> received  ('$' passes through; '$SYS/…' is broker-reserved)
```

**Rule:** `normaliseRoomWord()` lowercases, strips diacritics (`NFD` + strip `\u0300-\u036f`), drops everything outside `[a-z0-9-]`, and the final id is `<word>-<6 hex>` from `crypto.getRandomValues`. `+`, `#` and `/` are structurally excluded.

### Pattern 4: Viewer route detection (research question 4)

**What:** the query param is read once at the entry point; no router is introduced.

```tsx
// src/main.tsx
const room = new URLSearchParams(window.location.search).get("room");
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>{room ? <ViewerApp room={room} /> : <App />}</React.StrictMode>
);
```

**Note:** `React.StrictMode` double-invokes effects in development. Any subscribe-on-mount effect must therefore be genuinely idempotent and clean up fully — this is the existing codebase's own constraint and it applies to the MQTT client lifecycle.

### Anti-Patterns to Avoid

- **A stable/shared `clientId`.** Probed: it causes eviction (`close` on the first connection). Use a random clientId per session.
- **`console.log` / `console.error` on MQTT errors.** CONVENTIONS forbids logging; the status pill is the diagnostic surface.
- **Viewer writing `bingo-history`.** Same origin means the viewer would clobber the master's persisted game on a shared device (Pitfall 4).
- **Claiming "LIVE" from a successful `publish()`.** A publish callback proves the client accepted bytes, not that a viewer received them. Only the echo subscription (or a viewer-confirmed presence mechanism) is evidence.
- **Trust that `?room=` survives PWA install.** It does not — manifest `start_url` is `"/"` (`vite.config.ts`).
- **Introducing a component library.** D-12.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| MQTT protocol framing, reconnect, keepalive | A `WebSocket` + hand-written 3.1.1 packet encoder | `mqtt` 5.18.0 | Packet encoding, CONNECT/SUBACK/PUBLISH flag handling, keepalive ping timers and reconnect state are all subtle. The client is 104 KB gzip; hand-rolling saves bytes and costs correctness. |
| QR encoding | A QR matrix generator in SVG paths | `qrcode.react` 4.2.0 | Reed-Solomon EC, masking patterns, format/version info. 9.5 KB gzip does it correctly. |
| Retained-message store | A local "sync server" or BroadcastChannel shim | The broker's retained store | Retained delivery to a fresh subscriber is verified working; anything local only works on one device. |
| Presence counting | A custom heartbeat/presence protocol in Phase 1 | Nothing in Phase 1 (defer to Phase 2) | SYNC-03 says viewers never publish; D-10 declines to pull presence forward. Building it now contradicts both. |
| Routing | react-router | One `URLSearchParams` read in `main.tsx` | The app has exactly two modes selected by one query param. |
| Theme system | A second styling system for the viewer | Existing `var(--token)` layer | D-12. The viewer gets all 18 themes for free by reusing `.hero` / `.history-pill`. |
| Test framework | Vitest/Jest setup in Phase 1 | `tsc -b` + an optional `scripts/sync-smoke.mjs` | See `## Validation Architecture`. Introducing a runner mid-phase is a scope decision the boss has not made. |

**Key insight:** in this domain the hard parts are the protocol and the broker's semantics, not the UI. Everything hard here is delegated to `mqtt` and to the broker; everything left in the repo should be small, typed, and testable by reading it.

## Common Pitfalls

### Pitfall 1: The `bingo/` topic prefix on a public broker is already occupied, and room words give zero isolation
**What goes wrong:** two strangers on the same public broker with the same room word see each other's games; worse, anyone at all can subscribe `bingo/#` and watch every room.
**Evidence (this session, 2026-12-18):** an anonymous client on `wss://broker.hivemq.com:8884/mqtt` subscribed to `bingo/#` and received **153 messages in 4 seconds** from topics belonging to someone else's live games — `bingo/kayg9d/b/4-174-497126b0d6`, `bingo/kayg9d/b/2-185-497126b0d6`, `bingo/xnedvy/b/2-81-497126b0d6`. A separate probe of `test/#` returned 78 messages in 4 s including a third party's smart-home topics. On EMQX, `bingo/#` returned only 3 messages in the same window (quiet at that moment — not a guarantee).
**Why it happens:** a public broker has one global topic tree and anonymous clients may subscribe any filter the ACL allows. Both brokers reject a bare `#` and `+/+/+/+` at SUBACK (`"Subscribe error: Unspecified error"`) but accept every *prefixed* wildcard, so the ACL blocks root-level snooping only.
**How to avoid:** (a) fold per-install entropy into the room id — `<word>-<6 hex>` gives 16.7M combinations, making *accidental* collision negligible; (b) accept explicitly that this is obfuscation, not security — PROJECT.md already puts end-to-end encryption out of scope; (c) never put a room word that a stranger might also pick (a dictionary word alone is the worst case); (d) record the residual risk in the plan rather than claiming isolation.
**Warning signs:** a viewer showing numbers it did not draw; a game history that changes without the master touching it.
**Must be decided, not assumed:** the exact entropy scheme (Open Question 1). SYNC-01 specifies `bingo/<room>/state`; adding an entropy segment changes the typeable string D-02 promises users to type.

### Pitfall 2: SYNC-03 ("viewers never publish") is unverifiable on the wire, and any presence mechanism breaks it
**What goes wrong:** the phase claims a property the architecture cannot enforce, and the natural fix for the viewer count silently violates it.
**Evidence:** a viewer client connected anonymously to both default brokers and published successfully; wildcard subscription was also accepted. Nothing on the client or broker distinguishes a "viewer" from a "master".
**How to avoid:** state plainly in the plan that SYNC-03 is a code-discipline requirement verified by review (`ViewerApp.tsx` imports no publish path) and by the smoke harness, not by the broker. If the boss wants the D-06 count, the wire *must* carry viewer→broker presence traffic and SYNC-03's wording must change to "viewers never publish game state".
**Warning signs:** scope creep where the viewer grows a publish call "just for presence".

### Pitfall 3: An installed viewer PWA loses `?room=`
**What goes wrong:** the elder adds the viewer to the home screen; the manifest `start_url` is `"/"` (`vite.config.ts`), so the installed app opens with no room and shows "Waiting for the caller" forever.
**Why it happens:** the query param is the only carrier of room identity, and the manifest is static.
**How to avoid:** the viewer persists the room (`bingo-room`) and the resolved broker (`bingo-broker`) on first load; on a load with no `?room=`, resume from storage. The query param wins when present and overwrites storage. This also makes D-02's typed fallback symmetric with the QR path.
**Warning signs:** "it works in the browser but not from the home screen icon".

### Pitfall 4: The viewer must not write `bingo-history`
**What goes wrong:** the master phone and a viewer share an origin; if the viewer's history mirror uses the same key as the master (`src/App.tsx:31` reads `"bingo-history"`, `src/App.tsx:128` writes it), opening a viewer on the master's own phone corrupts the master's game.
**How to avoid:** `ViewerApp.tsx` holds history in component state only, never persisted. Viewer-side persisted keys are limited to `bingo-theme` (D-04, already written by the existing theme effect), `bingo-room`, and `bingo-broker`.
**Warning signs:** the master's drawn count changes when a viewer is opened on the same device.

### Pitfall 5: A `seq` counter that resets on master reload freezes every viewer
**What goes wrong:** the viewer applies `seq > lastSeq`; the master reloads and starts its counter at 0; every subsequent snapshot is dropped and the display is silently frozen on the last number.
**How to avoid:** `seq = Math.max(Date.now(), lastSeq + 1)` on the master (Pattern 2). Strictly increasing, survives reload, no same-millisecond tie.
**Warning signs:** viewers stop updating exactly after the master is refreshed.

### Pitfall 6: The broker WebSocket path is load-bearing, and the approved placeholder encodes a failing URL
**What goes wrong:** a user types a broker URL into the D-08 settings sheet and nothing ever connects, with no diagnostic (CONVENTIONS forbids logging).
**Evidence (this session, `probe10`/`probe11`, 2026-12-18):**

```
wss://broker.emqx.io:8084/mqtt     OK  (1.7 s)
wss://broker.emqx.io:8084/mqtt/    OK  (1.2 s)
wss://broker.emqx.io:8084          TIMEOUT
wss://broker.emqx.io:8084/          TIMEOUT
wss://broker.emqx.io:8084/foo       TIMEOUT
wss://broker.emqx.io:8084/mqttws    TIMEOUT
broker.emqx.io:8084  (no scheme)    connack timeout
wss://broker.hivemq.com:8884        connack timeout   <- path required here too
wss://broker.hivemq.com:8884/foo    connack timeout
```

The UI-SPEC Copywriting Contract specifies the custom-input placeholder as **`"wss://your-broker.example.com:8084"`** — exactly the shape that fails. This must be corrected to include a path (e.g. `wss://your-broker.example.com:8084/mqtt`) and the sheet hint should say the path matters.
**Also:** `ws://` from an HTTPS-hosted page is blocked as mixed content by the browser (not reproducible headlessly here — `[ASSUMED]`, but standard browser behaviour). Validate the scheme client-side and refuse `ws://` when `location.protocol === "https:"`.
**Warning signs:** the settings sheet "applies" successfully but the status pill never reaches LIVE.

### Pitfall 7: Broker throttling under reconnect storms
**What goes wrong:** repeated rapid connection churn against a public broker produces `connack timeout` after a burst of connections.
**Evidence:** during a probe that opened ~10 connections in quick succession against HiveMQ, one connect failed with `Error: connack timeout` from mqtt.js; pacing the same operations 4 s apart made all six subsequent trials succeed. This is consistent with anonymous-connection rate limiting and is not documented in any client docs I could reach.
**How to avoid:** Phase 1 sets `reconnectPeriod: 0` (no automatic thrash); Phase 2's backoff must be exponential with jitter, not mqtt.js's default 1 s.
**Warning signs:** the app works, then stops working after a few reloads, then works again later.

### Pitfall 8: `+` and `#` inside a room word silently kill delivery
**Evidence:** see Pattern 3 probe output — `bingo/a+b/state` and `bingo/a#b/state` produced `NO-MSG` while accented and spaced topics round-tripped fine.
**How to avoid:** `normaliseRoomWord()` strips everything outside `[a-z0-9-]` before the id is used as a topic segment.

### Pitfall 9: Phase 1 must not imply freshness it does not have
**What goes wrong:** the master shows "LIVE" because `publish()` resolved, or a viewer keeps a bright hero while its socket is dead.
**How to avoid:** the master's status derives from the mqtt.js connection state *plus* an echo of its own retained topic; the viewer's hollow-dot "NOT LIVE" label appears as soon as the connection is not connected. UI-SPEC already fixes the copy; the plan must wire the state, not just the markup. Phase 2 owns recovery — Phase 1 owns honesty.

### Pitfall 10: Mobile backgrounding kills the WebSocket (Phase 2 territory)
**What goes wrong:** iOS Safari and Android Chrome suspend backgrounded tabs and often kill the socket without firing a reliable event; the viewer looks live and is not.
**Status:** carried forward to Phase 2 (RES-01). Phase 1's obligation is only that it never *claims* live while it is not. Desk research on this is MEDIUM confidence; STATE.md already flags real-device verification as required in Phase 2.

## Code Examples

### Resolving the broker (D-08)

```ts
// src/brokers.ts — mirrors src/themes.ts:273-276 loadThemeId() shape exactly.
export type Broker = { id: string; label: string; url: string; isDefault: boolean };

export const DEFAULT_BROKERS: Broker[] = [
  { id: "hivemq", label: "HiveMQ public (default)", url: "wss://broker.hivemq.com:8884/mqtt", isDefault: true },
  { id: "emqx", label: "EMQX public (default)", url: "wss://broker.emqx.io:8084/mqtt", isDefault: true },
];

const STORAGE_KEY = "***";

// Probed 2026-12-18: scheme is required and the WebSocket path is load-bearing.
export function isValidBrokerUrl(raw: string): boolean {
  const url = raw.trim();
  if (!/^wss:\/\/[^/\s]+(:\d+)?(\/[^\s]*)?$/i.test(url)) return false;
  if (typeof window !== "undefined" && window.location.protocol === "https:" && url.toLowerCase().startsWith("ws://")) return false;
  return true;
}

export function loadBroker(): Broker {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULT_BROKERS[0];
    const url = JSON.parse(saved);
    if (typeof url !== "string" || !isValidBrokerUrl(url)) return DEFAULT_BROKERS[0];
    return { id: "custom", label: "Custom server", url, isDefault: false };
  } catch {
    return DEFAULT_BROKERS[0];
  }
}
```

### Normalising the room id (Pitfall 1 / Pitfall 8)

```ts
// src/room.ts
export function normaliseRoomWord(word: string): string {
  return word
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")   // acao stays acao; no '+', '#' or '/' can survive
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 24);
}

export function makeRoomId(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${normaliseRoomWord(randomPtBrWord())}-${hex}`;
}
```

### Publishing from the master (SYNC-01)

```tsx
// src/App.tsx — the publish mirrors state in an effect, per CONVENTIONS (never inside the handler).
const lastSeqRef = useRef(0);

useEffect(() => {
  publishSnapshot({ v: 1, seq: Math.max(Date.now(), lastSeqRef.current + 1), current: last, history })
    .then((seq) => { lastSeqRef.current = seq; });
}, [history]);
```

### The viewer's seq guard (SYNC-02)

```tsx
// src/ViewerApp.tsx
const lastSeqRef = useRef(-1);
// on message: const s = parseSnapshot(payload); if (!s || s.seq <= lastSeqRef.current) return;
//             lastSeqRef.current = s.seq; setHistory(s.history);
```

### QR (JOIN-01)

```tsx
import { QRCodeSVG } from "qrcode.react";

// Props and defaults verified from qrcode.react@4.2.0 lib/index.d.ts:
//   value: string | string[]  (required)
//   size?: number             @defaultValue 128
//   level?: 'L'|'M'|'Q'|'H'  @defaultValue L
//   bgColor?: string          @defaultValue #FFFFFF
//   fgColor?: string          @defaultValue #000000
//   includeMargin?: boolean   @deprecated (use marginSize)  @defaultValue false
//   marginSize?: number       @defaultValue 0
//   boostLevel?: boolean      @defaultValue true
//   minVersion?: number       @defaultValue 1
const viewerUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
// + broker param when the master is not on a default broker — see Open Question 3.
<QRCodeSVG value={viewerUrl} size={240} level="M" marginSize={4} fgColor="var(--text)" bgColor="var(--surface)" />
```

Keep the QR short: a 30–45 character URL encodes at a low QR version, which means large modules — the difference between an elder's phone scanning it at arm's length in a noisy hall and not.

## State of the Art

| Old approach | Current approach | When changed | Impact |
|--------------|------------------|--------------|--------|
| mqtt.js 4.x (`mqtt@4`, CommonJS, `mqttjs` global) | mqtt.js 5.x with ESM browser build and `exports` map | 5.x line, current release 5.18.0 (2026-12-15) | 5.x is what Vite resolves for `import mqtt from "mqtt"`; the browser build is a single prebundled ESM file, so bundle analysis must account for it as one blob. |
| `includeMargin` boolean | `marginSize` number of modules | qrcode.react 4.x | `includeMargin` is marked `@deprecated` in the shipped types. Use `marginSize`. |
| Component libraries for new UI | Existing CSS-variable layer | D-12 | Locked for this phase. |

**Deprecated/outdated:**
- `includeMargin` on `QRCodeSVG` — deprecated in favour of `marginSize` (`qrcode.react@4.2.0` `lib/index.d.ts`).
- `React.FC` and arrow-default component exports — forbidden by CONVENTIONS.
- Inheriting mqtt.js defaults for `keepalive`/`reconnectPeriod` — set explicitly; the defaults were not probed and Pitfall 7 shows churn is punished.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `ws://` broker URLs are blocked from an HTTPS page as mixed content. Not reproducible headlessly (Node has no mixed-content policy); `ws://` connected fine from Node, proving the failure is browser-side policy, not broker-side. | Pitfall 6, `isValidBrokerUrl` | Low. If wrong, users lose nothing — the client-side check only rejects a URL that would have failed anyway on an https host. |
| A2 | HiveMQ's `connack timeout` under connection churn is anonymous rate limiting. Could equally be transient public-broker load. | Pitfall 7 | Medium. If it is not rate limiting, the "pace your reconnects" advice is unnecessary but harmless; Phase 2's exponential backoff with jitter is correct either way. |
| A3 | mqtt.js's default `keepalive` and `reconnectPeriod` values. The option names are verified in the shipped `.d.ts`; the default *values* were not read. | Pattern 1 options table | Low. The recommendation is to set both explicitly, which makes the defaults irrelevant. |
| A4 | iOS Safari / Android Chrome suspend backgrounded tabs and kill WebSockets unreliably. Community-documented; no device available here. STATE.md already rates this MEDIUM and assigns real-device verification to Phase 2. | Pitfall 10 | Medium-High, but out of Phase 1 scope by the roadmap. Phase 1's obligation (never claim LIVE while not live) holds regardless. |
| A5 | The projection "app JS ≈ 3× today" after adding mqtt. Derived from measured esbuild output (346,571 raw / 106,624 gzip for mqtt alone vs 159,697 / 51,836 for the current app), not from an actual `vite build` with mqtt installed. Vite's own minify/chunking will differ. | Package Legitimacy Audit | Low-medium. Must be re-measured on the first real build; the plan should carry that measurement as a task, not as an assumption. |
| A6 | The pt-BR word list used for room ids has on the order of 10³ usable words. Determines how much entropy the suffix must carry. | Pitfall 1 | Low. Any list of that size makes a 6-hex suffix sufficient against accidental collision. |
| A7 | Public broker uptime on event day. Unknowable in advance; both defaults responded during this research session. | Environment Availability | Medium. Mitigation is D-08's user-configurable broker, plus the honest hollow-dot status. |

**Nothing else in this document is assumed:** every broker-behaviour claim below is tagged with the probe that produced it.

## Open Questions

> **RESOLVED 2026-12-19** — all six questions below were answered by the boss in the planning
> checkpoint; the authoritative answers and the authorization trail are in
> `01-CHECKPOINT-QUESTIONS.md` ("Boss decisions 2026-12-19"). One-line resolutions:
> OQ1 room-id entropy → **B: bare word only**, collision risk accepted (boss); OQ2 viewer count →
> **ships as a broker-derived estimate** via viewer presence + LWT, SYNC-03 re-worded to "never
> publishes game state"; OQ3 QR broker param → **`&broker=` appended only on non-default brokers**;
> OQ4 BINGO field → **snapshot extended to `{v,seq,current,history,bingo}`** (D-07 amended, boss);
> OQ5 broker credentials → **anonymous-only in Phase 1** (deliberate scope boundary); OQ6 placeholder
> copy → **already amended in 01-UI-SPEC.md** to include the `/mqtt` path. The original question
> text is preserved below for provenance; do not treat these as open.

These need a boss decision. Each is a place where the research evidence contradicts an approved document, or where two locked decisions cannot both be satisfied literally.

1. **Room-id entropy vs D-02's typeable fallback.** SYNC-01 fixes the topic as `bingo/<room>/state`, and the `bingo/` prefix is demonstrably occupied by a third party's live app on HiveMQ public. Recommendation: room id = `<pt-br-word>-<6 hex>` (e.g. `acao-9f3c14`), stable per master phone (satisfies D-01), typeable (satisfies D-02), 16.7M combinations (makes accidental collision negligible). Alternative: keep the bare word and accept that a stranger on the same public broker may share the topic. **This cannot be assumed — it changes what the user types.**

2. **D-06 viewer count vs SYNC-03 "viewers never publish" vs D-10 "no presence work pulled forward".** These three cannot all hold. Verified: `$SYS/broker/connection/#` subscription is accepted but delivers **0 messages** on both defaults, so `$SYS` cannot back a count; retained presence persists forever after a client leaves cleanly (probed), so a retained-only count over-counts permanently; the only mechanism that produces a defensible estimate is a per-viewer heartbeat topic with a master-side TTL — and that requires viewers to publish. Note also that **viewer count is not among ROADMAP Phase 1's success criteria**, while CONTEXT.md's phase boundary lists it. Recommendation: **Phase 1 ships no viewer count**; the master shows only its own connection status (LIVE / RECONNECTING), which is free and honest. Defer the count to Phase 2 alongside RES-01/RES-02. If the boss wants the count in Phase 1, SYNC-03's wording must become "viewers never publish game state".

3. **Does the QR encode the broker?** D-08 lets the master point at any broker; viewers have no broker control. If the master is on a custom broker, a QR carrying only `?room=` produces viewers on the default broker that never see anything (D-09 makes that silent). The UI-SPEC copy contract specifies the viewer URL as `<origin>?room=<word>` with no broker. Recommendation: append `&broker=<urlencoded wss url>` **only when the master is not on a default broker**, keeping the default-path QR as short as possible. Needs confirmation because it lengthens the QR (more modules, harder to scan at distance).

4. **BINGO has no field in the locked snapshot contract.** D-05 requires viewers to display BINGO; D-07 locks the payload as `{v, seq, current, history}`. Recommendation: extend to `{v, seq, current, history, bingo}` now — Phase 1 is the only moment where a contract change costs nothing, because no viewers are deployed yet. Alternative: viewers infer BINGO from `history` becoming empty, which cannot distinguish reset-from-BINGO and would flash BINGO on every reset.

5. **Custom broker with authentication.** mqtt.js supports `username`/`password` (verified option names). The UI-SPEC settings sheet has no credential fields, and both defaults are anonymous. Recommendation: Phase 1 supports anonymous brokers only and says so in the sheet hint; adding credentials is a later decision, not a silent gap.

6. **Custom broker placeholder copy.** Evidence-backed correction required: the UI-SPEC placeholder `"wss://your-broker.example.com:8084"` produces a URL that does not connect (Pitfall 6). Must become something like `"wss://your-broker.example.com:8084/mqtt"`, and the hint should mention that the path matters. The UI-SPEC was checker-verified before this evidence existed; the orchestrator should record the amendment.

## Environment Availability

Probed on this machine, 2026-12-18:

| Dependency | Required by | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | build, typecheck, probe scripts | ✓ | v24.22.3 | — |
| npm | install | ✓ | 11.19.1 | pnpm also present (12.23.0); repo lockfile is `pnpm-lock.yaml` |
| pnpm | install (repo convention) | ✓ | 12.23.0 | npm works but would create a second lockfile — **use pnpm** |
| TypeScript | `tsc -b` gate | ✓ | 5.6.3 (local `node_modules/.bin/tsc`) | — |
| HiveMQ public `wss://broker.hivemq.com:8884/mqtt` | SYNC-01/02, JOIN-02 | ✓ | connects in 1.4–3.9 s; retained ✓; LWT ✓; `bingo/#` wildcard ✓ (occupied by a third party) | EMQX |
| EMQX public `wss://broker.emqx.io:8084/mqtt` | SYNC-01/02, JOIN-02 | ✓ | connects in 1.7–2.1 s; retained ✓; LWT ✓; `bingo/#` quiet during probing | HiveMQ |
| HiveMQ `:8883`, `:443`; EMQX `:8083`, `:443` (wss) | broker options | ✗ | socket hang up / EPROTO / timeout | use 8884 / 8084 — **note this is one network's egress policy, not a universal fact** |
| Test framework | validation | ✗ | none (no test files, no config, no CI, no `.github/`) | `tsc -b` + optional `scripts/sync-smoke.mjs` |
| Real phones (iOS Safari, Android Chrome) | VIEWER-01 readability, backgrounding | ✗ | not available to this agent | human verification at end of phase (config: `human_verify_mode: "end-of-phase"`) |

**Missing dependencies with no fallback:**
- A real-device matrix for VIEWER-01 and for mobile backgrounding. Phase 1's success criterion 4 ("large, high-contrast, readable at distance") cannot be machine-verified; it is human-only.

**Missing dependencies with a fallback:**
- Test infrastructure → `tsc -b` (verified: current tree typechecks clean in 4.2 s) plus an optional headless broker smoke script.
- Primary broker availability on event day → D-08's user-configurable broker is the fallback, and it is the reason that decision was made.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json`, so this section is required. The honest headline: **this project has no test framework, no linter, and no CI. The only automated gate that exists today is `tsc -b`, and it took 4.2 s against the current tree (verified 2026-12-18).** Every claim below about what is automatable is stated against that baseline, not against an imagined one.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | none installed. No `vitest`/`jest` config, no `*.test.*`/`*.spec.*` files, no test script in `package.json`, no `.github/` |
| Config file | none — see Wave 0 |
| Quick run command | `./node_modules/.bin/tsc -p tsconfig.json --noEmit` (verified 4.2 s, clean) |
| Full suite command | `pnpm build` (= `tsc -b && vite build`) — the only command that also exercises bundling and the Workbox precache manifest |

### Phase Requirements → Test Map

| Req ID | Behavior | Test type | Automated command | Exists? |
|--------|----------|-----------|------------------|--------|
| SYNC-01 | Master publishes a full snapshot on every draw/undo/reset; retained is set; payload shape is `{v, seq, current, history}` | integration (headless, against a real broker) | `node scripts/sync-smoke.mjs` — publisher + fresh subscriber, assert retained replay and shape | ❌ Wave 0 |
| SYNC-01 (type-level) | `Snapshot` type is strict; no `any` leaks into the publish path | static | `./node_modules/.bin/tsc -p tsconfig.json --noEmit` | ✅ existing |
| SYNC-02 | Viewer applies only strictly-newer `seq`; a regressed/duplicate snapshot is dropped | integration | `node scripts/sync-smoke.mjs` — publish seq 5 then 3 then 5, assert the viewer state never regresses | ❌ Wave 0 |
| SYNC-02 (master reload) | `seq` does not reset across a master restart | integration | smoke script: two sequential "sessions" with different clientIds on the same topic, assert monotonic seq | ❌ Wave 0 |
| SYNC-03 | Viewer never publishes | **manual / review** — grep-based, not a test | `grep -rn "publish" src/ViewerApp.tsx` must return no calls | ✅ runnable today as a review step |
| JOIN-01 | QR encodes `<origin>?room=<id>` and scans from a phone camera | **human-only** | — (no automation exists for camera scanning) | human, end-of-phase |
| JOIN-02 | Mid-game joiner sees current state with no handshake | integration **+** human confirmation on a real phone | smoke script proves the retained replay; the phone proves the UX | ❌ Wave 0 (script) / human |
| VIEWER-01 | Large, high-contrast, readable at distance; zero controls on the viewer body | **human-only** visual | — | human, end-of-phase |

### Sampling Rate

- **Per task commit:** `./node_modules/.bin/tsc -p tsconfig.json --noEmit` (~4 s)
- **Per wave merge:** `pnpm build` — catches bundle/PWA regressions the typecheck cannot see (verified baseline: current `dist/` JS is 159,697 raw / 51,836 gzip; re-measure after mqtt lands)
- **Per phase gate:** `pnpm build` green **plus** `node scripts/sync-smoke.mjs` green if the Wave 0 harness is built **plus** the human checks below

### Wave 0 Gaps

- [ ] `scripts/sync-smoke.mjs` — headless broker harness covering SYNC-01, SYNC-02 and JOIN-02's wire behaviour with no browser. **Feasible and proven**: every probe in this document was exactly this shape, run against the real brokers in under 30 s. Requires `mqtt` as a dependency (it is a runtime dependency anyway) and network access at verify time. Must live outside `src/` so `tsconfig.json`'s `include: ["src"]` does not typecheck it.
- [ ] No test framework is introduced. Adding Vitest is a scope decision the boss has not made; the smoke script delivers most of the value for one file of plain JS.
- [ ] Human checklist for end-of-phase (config `human_verify_mode: "end-of-phase"`): QR scans on one iOS and one Android camera; viewer readable at distance by an actual elder reader; BINGO overlay does not clip at a 320 px viewport (UI-SPEC backstop cell).
- [ ] Measurement task, not a test: record the real `vite build` bundle size with mqtt installed, replacing assumption A5.

## Security Domain

`workflow.security_enforcement` is `true` with `security_asvs_level: 1`, `security_block_on: "high"`. PROJECT.md puts authentication, accounts and end-to-end encryption out of scope; this section records what that means concretely rather than treating it as a waiver.

### Applicable ASVS Categories (level 1)

| ASVS Category | Applies | Standard control in Phase 01 |
|---------------|---------|------------------------------|
| V2 Authentication | no — explicitly out of scope (PROJECT.md) | Anonymous MQTT connect. mqtt.js supports `username`/`password` if a user-supplied broker ever requires them (Open Question 5). |
| V3 Session Management | partial | `clean: true` means no broker-side session; the only session-like state is the retained message and localStorage. Random per-session `clientId` is mandatory (eviction, Pitfall 1/probe). |
| V4 Access Control | **yes, and unenforceable** | No control exists. Any anonymous client can subscribe `bingo/#` and read every room (probed). Entropy in the room id raises the cost of *accidental* collision only. Must be written down as an accepted risk, not silently omitted. |
| V5 Input Validation | yes | Two validators: `isValidBrokerUrl()` (scheme required, path preserved) and `normaliseRoomWord()` (strips `+ # /` and diacritics). Plus shape+value validation of every inbound snapshot per CONVENTIONS. |
| V6 Cryptography | no | TLS is the broker's (`wss://`); the client never handles keys. Room-id entropy uses `crypto.getRandomValues`, never `Math.random`. |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard mitigation | Phase 01 posture |
|---------|--------|---------------------|------------------|
| Topic sniffing / wildcard subscription on a shared public broker | Information disclosure | Unique high-entropy topic namespace, or a private/authenticated broker | **Accepted risk.** Entropy mitigates accidental collision only; a deliberate listener on `bingo/#` sees everything (probed: 153 msgs/4 s). E2E encryption is out of scope per PROJECT.md. |
| Topic collision / cross-talk between strangers | Spoofing | Entropy-bearing room id; never a dictionary word alone | Mitigated by Open Question 1's recommendation; unmitigated if the bare word is kept. |
| Malformed or hostile snapshot payload | Tampering | Shape + value validation on every inbound message | `parseSnapshot()` validates array-ness, numeric range 1–75, and seq type — same discipline as `loadHistory()` at `src/App.tsx:29-41`. |
| Mixed-content / downgrade to `ws://` | Information disclosure | Reject `ws://` when the page is https | Client-side scheme validation (Assumption A1). |
| SSRF-ish "point the app at an arbitrary host" | Elevation | Constrain the scheme, show the resolved target, keep it master-only | D-08 already restricts the surface to the master; the validator constrains scheme only, not host — deliberate, since "any broker" is the feature. |
| Denial of service via reconnect storms | Denial of service | Exponential backoff with jitter | Phase 1 sets `reconnectPeriod: 0`; Phase 2 owns backoff (Pitfall 7). |
| localStorage poisoning of room/broker | Tampering | Validate on read, fall back to defaults, never throw | Matches the existing `loadThemeId()` / `loadJokes()` pattern exactly. |

## Sources

### Primary — live probes run in this session (2026-12-18, Node v24.22.3, mqtt 5.18.0)

All probes ran from `/tmp/mqtt-probe` against the real public brokers. Probe scripts and raw results are reproducible; each finding below names its probe.

- **`probe.mjs`** — wss endpoint reachability: HiveMQ `8884` ✓ (1.4 s), EMQX `8084` ✓ (2.1 s); HiveMQ `8883`/`443` ✗, EMQX `8083`/`443` ✗.
- **`probe3.mjs`** — exact-topic pub/sub round trip, cross-client delivery, retained replay, MQTT v5 connect: all ✓ on HiveMQ.
- **`probe4.mjs`** — the decisive one. HiveMQ: `bingo/#` → **153 msgs/4 s from a third party's topics**; two independent same-room subscribers both received the same publish; retained → fresh joiner ✓; LWT on abrupt close ✓; full 75-number snapshot = **257 bytes**; 0-byte retained clears the retained message. EMQX: same behaviour, quieter namespace at that moment.
- **`probe5.mjs` / `probe6.mjs`** — retained replay to a fresh clean-session subscriber: **6/6 trials** (3 per broker) at qos 0 and qos 1.
- **`probe7.mjs` / `probe8.mjs`** — wildcard policy: bare `#` and `+/+/+/+` **rejected at SUBACK** ("Subscribe error: Unspecified error"); `bingo/+`, `bingo/#`, `test/#` accepted; `$SYS/broker/connection/#` accepted but **0 messages**.
- **`probe9.mjs`** — presence shape `…/presence/+`: single-level wildcard accepted on both brokers; LWT delivered on abrupt close on both; retained presence persists after a clean leave (over-count direction confirmed).
- **`probe10.mjs` / `probe11.mjs`** — broker URL parsing: scheme mandatory; **path is load-bearing** (`/mqtt` ✓, `/` ✗, empty ✗, `/foo` ✗, `/mqttws` ✗ on both defaults).
- **`probe12.mjs`** — duplicate `clientId` causes the first connection to emit `close` (eviction).
- **`probe13.mjs`** — topic character tolerance: accented and spaced topics round-trip; `+` and `#` in a topic segment silently break delivery.
- **esbuild 0.28.2 bundle measurement** — mqtt alone 346,571 raw / 106,624 gzip; qrcode.react 25,718 / 9,476; current app `dist/` 159,697 / 51,836.

### Primary — installed package sources read this session

- `mqtt@5.18.0` `package.json` (`exports`, `module`, `dependencies`) and `build/lib/client.d.ts:47-100` — verbatim client and publish option names.
- `qrcode.react@4.2.0` `lib/index.d.ts:60-125` — verbatim prop names and `@defaultValue` annotations.
- `gsd-tools query package-legitimacy check` (gsd-core 1.20.1) — verdicts in `## Package Legitimacy Audit`.

### Primary — project sources read this session

- `.planning/PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `.planning/config.json`
- `.planning/phases/01-…/01-CONTEXT.md`, `01-UI-SPEC.md`, `.planning/research/SUMMARY.md`
- `.planning/codebase/{ARCHITECTURE,CONVENTIONS,INTEGRATIONS,STRUCTURE}.md`, `.claude/CLAUDE.md`
- `package.json`, `tsconfig.json`, `vite.config.ts`, `src/App.tsx`, `src/main.tsx`, `src/themes.ts`, `src/index.css:1-32`

### Tertiary (LOW confidence, marked for validation)

- Mobile backgrounding behaviour (iOS Safari vs Android Chrome) — no device available; carried to Phase 2.
- Mixed-content blocking of `ws://` from an https page — standard browser behaviour, not reproducible headlessly (A1).

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — versions read from the npm registry this session; mqtt 5.18.0 and qrcode.react 4.2.0 both installed and exercised.
- Transport / wire behaviour: **HIGH** — every claim about retained, LWT, wildcards, clientId eviction, URL parsing and topic characters comes from a probe run in this session against the actual default brokers.
- Broker collision risk: **HIGH** — demonstrated, not reasoned: 153 third-party messages observed under `bingo/#`.
- Architecture: **HIGH** — follows directly from verified transport semantics plus the codebase's existing patterns.
- Pitfalls: **HIGH** for the broker-side ones (all probed); **MEDIUM** for mobile lifecycle (no device).
- Scope/requirements coherence: **MEDIUM** — three contradictions between locked decisions surfaced as Open Questions; they are decisions for the boss, not findings.

**Research date:** 2026-12-18
**Valid until:** 2027-01-18 for the broker endpoints and topic policy (public brokers change ACLs); 2026-12-25 for `mqtt` versions (5.18.0 is 3 days old at research time and the `SUS` verdict is release-recency driven — re-check before install if the phase slips).

**Probes retained at:** `/tmp/mqtt-probe/` (ephemeral — recreate from the descriptions above if needed). No project files were modified by this research; `tsconfig.tsbuildinfo` was verified unchanged by the typecheck run.
