# Phase 01 — Planner Checkpoint: 3 decisions needed before plans are written

**Raised:** 2026-12-19 by gsd-planner
**Status:** ANSWERED 2026-12-19 (boss decided directly in the boss pane)
**Source:** 01-RESEARCH.md `## Open Questions` (OQ1, OQ4, OQ5) + 01-PATTERNS.md "Open Questions the Planner Must Carry"

The research live-probed both default brokers and found evidence that contradicts or
unders-specifies three locked/requirement decisions. No D-01..D-13 record covers these
three; the researcher explicitly marked each "must be decided, not assumed". Planning is
paused here per the planner stop condition.

---

## Q1 — Room-id entropy (research OQ1; touches D-01 / D-02)

**Decision:** Does the room id carry a per-install entropy suffix?

**Context:** SYNC-01 fixes the topic as `bingo/<room>/state`. Probed 2026-12-18: the
`bingo/` prefix on HiveMQ public is **already occupied by a third party's live app**
(153 third-party messages in 4 s from an anonymous `bingo/#` subscription). A bare
pt-BR word room id gives zero collision protection on a shared public broker — two
strangers who pick the same word see each other's games. The research proved topic
namespacing cannot create secrecy on a public broker; it can only make *accidental*
collision vanishingly unlikely. The entropy scheme changes the string D-02 promises
the user types ("Camera trouble? Type this instead:").

**Options:**

- **A (research recommendation): `<word>-<6 hex>`** — e.g. `acao-9f3c14`, from
  `crypto.getRandomValues`. 16.7M combinations → accidental collision negligible.
  Still typeable, still contains the random pt-BR word (satisfies D-01's letter),
  stable per master phone (D-01). Cost: the typed fallback is word+6-hex, not a bare
  word; master shows the full id so D-02 still works.
- **B: bare word only** — keeps D-02's promise literally. Accepts the demonstrated
  collision risk; a pt-BR word list is ~10³ words, so a stranger picking the same
  word is possible but unlikely for a one-off family event. No change to what users type.

**Planner recommendation:** A.

---

## Q2 — BINGO carrier (research OQ4; touches D-05 vs D-07)

**Decision:** How does the BINGO state reach viewers?

**Context:** D-05 requires viewers to show BINGO (cleared by the master's next draw or
reset, no viewer-side toggle). D-07 locks the snapshot payload as
`{v, seq, current, history}` and is rated **one-way** ("changing it later requires a
coordinated viewer update"). There is no field for BINGO. The researcher flagged this
as a boss decision because it changes a one-way locked contract.

**Options:**

- **A (research recommendation): extend the snapshot** to
  `{v, seq, current, history, bingo}`. One topic, one seq-guarded stream; BINGO is
  just a field the next draw clears; viewers get it for free via the existing seq
  guard. Phase 1 is the only moment this contract change is free (no viewers deployed
  yet). Cost: amends D-07's locked payload now, with boss approval.
- **B: separate retained topic** `bingo/<room>/bingo` — keeps D-07 literally intact.
  Viewer subscribes to two topics; BINGO cleared by a 0-byte retained publish on the
  next draw (probed: 0-byte retained clears retention). Cost: two streams, no seq
  guard on the BINGO channel, cross-topic ordering only eventually consistent — more
  moving parts for a one-off event.

**Planner recommendation:** A — but this amends a decision the boss locked as one-way,
so the boss decides.

---

## Q3 — Broker credentials (research OQ5; touches D-08)

**Decision:** Does the master's broker settings sheet support username/password?

**Context:** D-08 says the user must be able to point at **any** broker server. Both
defaults (HiveMQ, EMQX) are anonymous. The UI-SPEC settings sheet has no credential
fields. An authenticated broker would silently fail to connect (no logging allowed by
CONVENTIONS; the status pill would just sit at CONNECTING/RECONNECTING).

**Options:**

- **A (research recommendation): anonymous-only in Phase 1**, sheet hint says so.
  Honest scope; credentials become a later decision, not a silent gap.
- **B: add username/password fields to the sheet now** — fully honors "any broker".
  Cost: sheet UI grows beyond the checker-verified contract; no known need for this
  event.

**Planner recommendation:** A.

---

## Resolved readings (stated, not asked — correct me if wrong)

- **OQ2 viewer count (D-06 + D-10):** count ships, labelled an estimate ("{n} watching"
  / "No viewers yet"). Mechanism: viewers publish a minimal retained presence message
  (random per-session id) with an LWT, master subscribes `bingo/<room>/presence/+`
  (single-level wildcard probed working) and counts; presence mechanism details are
  Claude's discretion per CONTEXT. **Consequence to confirm:** SYNC-03's requirement
  text becomes "viewers never publish **game state**" — presence-only publishing is
  authorized by D-06. REQUIREMENTS.md wording updated at phase close.
- **OQ3 QR broker (D-08):** the QR encodes the viewer URL; when the master is on a
  non-default broker, append `&broker=<urlencoded wss url>` so viewers follow the
  master (D-08: "they follow whatever the master's QR encodes"). Default-broker QR
  stays short for elder scanning.
- **OQ6 placeholder:** resolved — UI-SPEC Copywriting Contract already amended to
  `wss://your-broker.example.com:8084/mqtt` + "the path matters" hint.

## Handled at plan time, no boss action needed

- 10 probed edge cells (all unresolved/unclassified) → authored into `must_haves`
  per the spec-less probe fallback: defensible acceptance criteria as plain truths,
  the rest as `{ statement, verification: backstop }` markers or flagged assumptions.
  No silent drops.
- §B prohibition probe → `must_haves.prohibitions`, descriptor-less (flagged-unverified).
- `mqtt@5.18.0` carries a `[SUS]` legitimacy flag (release recency only; 4.8M weekly
  downloads, canonical repo) → one `checkpoint:human-verify` (gate=blocking-human)
  before install, per the package-legitimacy gate. Versions pinned exactly.
- Phase 01 sets `reconnectPeriod: 0` (no reconnect thrash against public brokers —
  probed connack-timeout under churn); Phase 2 owns backoff.

## Resume

Answered — see "Boss decisions 2026-12-19" below. Plans + SKELETON.md written the same day.

---

## Boss decisions 2026-12-19 (authorization trail)

The boss answered all three checkpoint questions directly. These are the authoritative
answers; the plan must_haves cite them.

- **Q1 — Room-id entropy: B (bare word only).** The room id stays a bare pt-BR word.
  D-02's typeable fallback ("Camera trouble? Type this instead:") shows a bare word.
  The boss **accepts the demonstrated collision risk on a shared public broker** as the
  price of the typeable fallback. This is an explicit, boss-authorized accepted risk:
  do NOT silently add entropy, do NOT re-raise it. Recorded as threat T-01-02 (accept).
- **Q2 — BINGO carrier: A (extend the snapshot).** The snapshot payload becomes
  `{v, seq, current, history, bingo}` — one topic, one seq-guarded stream. This
  **amends D-07's locked one-way payload**, boss-authorized 2026-12-19. Recorded on the
  implementing task with `<reversibility rating="one-way">` and the amendment authority.
- **Q3 — Broker credentials: A (anonymous-only in Phase 1).** The settings sheet states
  it; credentials are a later decision recorded as a deliberate scope boundary, not a
  silent gap. Recorded as threat T-01-08 (accept) + a sheet hint.

The three resolved readings stand unchanged (no boss correction):
- **OQ2:** viewer count ships as a broker-derived estimate (D-06/D-10); viewers publish a
  minimal retained presence message + LWT on `bingo/<room>/presence/+`; SYNC-03's text
  becomes "viewers never publish **game state**"; REQUIREMENTS.md wording updated at phase close.
- **OQ3:** QR appends `&broker=<urlencoded wss url>` only when the master is on a
  non-default broker; default-broker QR stays short.
- **OQ6:** UI-SPEC placeholder already amended to include the `/mqtt` path.
