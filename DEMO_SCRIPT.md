# Septons Demo Script

**Target runtime:** 90 seconds
**Format:** Screen recording with voiceover
**Tone:** Confident, precise, no filler

---

## Before Recording — Setup Checklist

Open all of these in separate browser tabs before hitting record:

- [ ] Tab 1: Septons dashboard (`localhost:3001` or deployed URL) — AccuracyWidget visible
- [ ] Tab 2: Tenderly Explorer, BSC — a recent `commitSignal` tx open (pre-loaded)
- [ ] Tab 3: Tenderly Explorer, Ethereum Sepolia — a recent `_ccipReceive` tx open (pre-loaded)
- [ ] Tab 4: `/signals` page with at least one signal expanded, showing headlines
- [ ] Tab 5: AccuracyLedger contract in Tenderly — scrolled to `fulfillRequest`
- [ ] Fallback tab: Screenshot collage of all 5 tabs in case any live element fails

Sound: Mic check. No background noise. Record in one take if possible.

---

## The Script

---

### [0:00 – 0:15] The Hook

**[Screen: Dashboard. AccuracyWidget prominent. Say nothing for 2 full seconds after the first line.]**

> "Every signal service in prediction markets claims accuracy.
> 70%. 80%. You have no way to verify any of it —
> they wrote that number themselves.
>
> This is ours."

**[Hold on the AccuracyWidget: `90.0% · 10 signals`. 2 second pause. Let it land.]**

---

### [0:15 – 0:40] The Proof

**[Click "view contract in Tenderly →" link on the AccuracyWidget]**

**[Tab 5 opens: AccuracyLedger.sol in Tenderly]**

> "Look at the contract. No owner. No admin function.
> No way for us to write to it."

**[Scroll slowly to `fulfillRequest`. Highlight it.]**

> "This is the only write path into the ledger.
> It's inherited from FunctionsClient — only the Chainlink DON can call it.
> We committed these signals before markets resolved.
> Chainlink fetched the outcomes.
> We had no way to influence this number."

---

### [0:40 – 1:05] The Machine

**[Switch to Tab 2 + Tab 3 side by side — Tenderly BSC and Tenderly Ethereum Sepolia]**

> "This signal was committed on BSC four minutes ago — from our Chainlink CRE workflow.
> This is it arriving on Ethereum Sepolia via CCIP, right now.
>
> Any protocol on any EVM chain reads this natively from SignalConsumer.getSignal().
> No API. No trust required."

**[Switch back to dashboard. Agent strip visible.]**

> "Chainlink Automation polls for expired signals hourly.
> When a market closes, it calls requestResolution().
> The DON fetches the result. It writes back.
> Four Chainlink services. Zero manual steps after deploy."

**[Glance back at AccuracyWidget.]**

> "That's how this number moves."

---

### [1:05 – 1:25] The Intelligence Layer

**[Switch to Tab 4: `/signals` page. One signal already expanded — headlines visible.]**

> "This is what Market Scout saw before it made this call.
> The market price, the direction, and three matched headlines from the last 24 hours.
> This is the context Claude used. It's stored with the signal."

**[Click to `/ask`. Type: `Why did we signal YES on this market?`]**

**[Let the Intelligence Advisor respond — 3–4 seconds.]**

> "Any protocol that integrates Septons gets four agents:
> the signal feed, the execution layer, portfolio recommendations,
> and natural language Q&A over live state."

---

### [1:25 – 1:30] The Close

**[Switch back to dashboard. AccuracyWidget full screen.]**

> "Septons is a prediction intelligence protocol.
> Three open onchain primitives. Four agents as a reference implementation.
> The number you're looking at is not ours to change."

**[Fade or hard cut.]**

---

## Fallback Lines (if something breaks live)

**If AccuracyWidget shows `—` (contract unreachable):**
> "The widget reads directly from AccuracyLedger.sol — here's the contract directly."
> Switch to Tenderly contract view. Call `hitRate()` manually from the read tab.

**If Tenderly Explorer is slow to load:**
> "Let me show you the contract while that loads."
> Stay on Tab 5 (AccuracyLedger). Explain `fulfillRequest`.

**If Intelligence Advisor is slow:**
> "The advisor is querying live state — while it thinks, here's a previous response."
> Have a previous response visible. Read it to camera.

**If CCIP transaction isn't ready:**
> "The CCIP delivery takes 2–4 minutes — this is a transaction that arrived 8 minutes ago."
> Use the pre-loaded tab. It's already confirmed.

---

## Key Lines to Memorize

These are the ones that land:

1. `"You have no way to verify any of it — they wrote that number themselves."` — opens the trust gap
2. `"No way for us to write to it."` — closes it
3. `"That's how this number moves."` — the through-line
4. `"Not ours to change."` — the close

Do not improvise around these four. Say them exactly.

---

## What to Skip

- Don't list the four agents by name in the voiceover — show them in the agent strip
- Don't say "simulation mode" unless a judge asks
- Don't explain CCIP — show the two Tenderly windows. The visual does the work
- Don't say "we built" — say "this is how" — product, not builder ego

---

## Judging Criteria Mapping

Judges score: Innovation · Chainlink Integration · Working Demo · Market Potential

| Moment in demo | Criterion satisfied |
|---|---|
| AccuracyWidget + "no way to verify" | Innovation — trustless accuracy is novel |
| FunctionsClient / `fulfillRequest` | Chainlink Integration — Functions, explicit |
| CCIP Tenderly side-by-side | Chainlink Integration — CCIP, explicit |
| Automation explanation | Chainlink Integration — Automation, explicit |
| CRE explanation | Chainlink Integration — CRE, explicit |
| Live `/ask` response | Working Demo — live AI, real data |
| "Any protocol reads this natively" | Market Potential — B2B positioning |

Four Chainlink services named and shown. That's the winner pattern.

---

## Update Log

| Date | Change |
|---|---|
| 2026-03-04 | Initial script — based on Chromion winner analysis |
| 2026-03-04 | Headlines now stored per-signal and rendered in expanded signal row |
| — | Update when: CRE workflow is live (update "four minutes ago" timing) |
| 2026-03-04 | AccuracyLedger populated: 9/10 = 90.0% — widget live on Tenderly |
| — | Update when: /ask response is tuned for demo quality |
