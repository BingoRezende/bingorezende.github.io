# Phase 01 — UI-SPEC decisions: ANSWERED 2026-12-18

> **Resolved.** Q1=master-only settings sheet, Q2=silently allowed, Q3=label as estimate, Q4=out of scope,
> Q5=accept the researcher's resolutions. Recorded as D-08..D-13 in `01-CONTEXT.md`; UI-SPEC sign-off closed.
> Superseded content kept below for provenance.

---

# Phase 01 — UI-SPEC decisions needed

UI-SPEC is written and passed all 7 checker dimensions. Two things need your answer before plan-phase runs: the researcher's open questions, and the probe's state-coverage confirmations.

**Probe result:** 48 applicable state cells across 8 UI elements, 0 unclassified, 0 resolved. The researcher already resolved most of these in its own `## UI Considerations` table; the probe engine classifies from scratch and leaves everything `unresolved` because it has no resolution input. Your answers below are what turns those into resolved/backstop rows.

## What the UI-SPEC locked (no action needed)

- No component library. It extends your existing 18-theme CSS-variable system rather than forking it with Tailwind/shadcn.
- Status is shape + text, never hue: filled dot = live, hollow dot = not-live. Color-only status is treated as an accessibility failure.
- 4 type sizes, 2 new weights (400/900). Sizes in `rem`, never `px`, so the elder reader's OS text-size setting works.
- Accent is reserved for exactly four uses, not sprayed on every interactive element.
- Viewer body has zero tappable controls (D-03), except the footer theme entry.
- Zero new hues — all 18 themes work on the viewer for free.

<form title="Phase 01 UI decisions" submit="Send answers">

### Q1 — Where does "any broker" get configured?

Your mid-planning change: HiveMQ/EMQX become defaults, user can point at any server. The UI-SPEC deliberately specifies no surface for it.

- **query param only** — `{value: q, label: "Query param only — ?broker=wss://…", note: "No UI, zero bundle cost. Only you and anyone you hand a link can set it. Nothing to build.", recommended: false}`
- **master-only settings sheet** — `{value: m, label: "Master-only settings sheet", note: "New header icon next to Jokes/Theme. Master decides the broker; viewers just follow the master's QR. Simplest coherent model."}`
- **master + viewer, per device** — `{value: b, label: "Master + viewer, persisted per device as bingo-broker", note: "Most flexible, most surface. A viewer on a different broker silently sees no viewers."}`

### Q2 — If a viewer points at a different broker than the master, what happens?

- **silently allowed** — `{value: silent, label: "Silently allowed", note: "The room just has no viewers. No error state to design.", recommended: true}`
- **design an error state** — `{value: error, label: "Design an explicit error state", note: "Needs copy and a detection mechanism; Phase 1 scope grows."}`

### Q3 — Viewer count (D-06): estimate or fact?

Broker-derived counts are wrong in both directions — a phone that left cleanly still counts, a dropped phone undercounts.

- **label as estimate** — `{value: est, label: "Label it as an estimate", note: "No new protocol work. Copy says so.", recommended: true}`
- **require accurate presence** — `{value: fact, label: "Require a presence mechanism accurate enough to show as fact", note: "Real protocol work; may pull Phase 2 resilience forward."}`

### Q4 — Jokes/frases on the viewer?

- **out of scope** — `{value: out, label: "Out of scope for Phase 1", note: "Viewer stays a pure display. Matches the current UI-SPEC.", recommended: true}`
- **show the same toast** — `{value: in, label: "Viewer shows the same jokes toast", note: "Materially different viewer screen; more Phase 1 surface."}`

### Q5 — State-coverage rows the probe left unresolved

For each, pick a resolution. "Backstop" means it stays open as a held-out visual check at verify time rather than an explicit acceptance criterion.

- **accept the researcher's resolutions** — `{value: accept, label: "Accept what the researcher already resolved", note: "Its 9 explicit + 4 backstop rows stand; the remaining unresolved rows become planner assumptions.", recommended: true}`
- **review individually** — `{value: review, label: "Review each of the 48 cells individually", note: "Slowest, most thorough. I'll send them in batches."}`

</form>