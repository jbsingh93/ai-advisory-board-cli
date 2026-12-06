# `docs/specs/discussion-verdict.md` — Board Verdict card (Phase 9 Gap 1)

**Phase:** 9 (Decision Intelligence) — Chunk 2 (Gap 1).
**Surface:** `data-testid="tab-discussions"` sidebar → discussions list → chat view → pinned **Board Verdict** card above the round stream.
**Endpoints:**
- `POST /api/discussions/:id/verdict` → 202. Regenerates the verdict in the background.
- `GET /api/discussions/:id` → the discussion payload now includes `verdict` + `frame`.
- WebSocket `/ws` streams `verdict_started`, `verdict_done`, `verdict_failed` (and the usual `discussion_completed` once the engine returns — the verdict is synthesized inside `finalizeConclusion` *before* conclude completes, so on a fresh conclude the card is already populated when `discussion_completed` lands).

**Engine:** `src/core/discussion/finalize.ts:finalizeConclusion` → `aggregateRound` (Gap 2) → `runRedTeam` → `generateVerdict`. On-demand path: `generateAndPersistVerdict`.

## Pre-conditions
- `aab ui` running on http://localhost:3737.
- Workspace with ≥3 active members and `decisionIntelligence.enabled`/`.verdict` at their defaults (ON).
- A question that **splits the board** so the confidence band reflects dispersion (e.g. an enterprise-vs-SMB pivot). Set a low `maxTurnsPerDiscussion` (e.g. 2) and `enableUserInteraction: false` so the discussion concludes quickly without HITL.
- `claude` CLI installed.

**`data-testid` references:** `verdict-card`, `verdict-recommendation`, `verdict-confidence`, `verdict-dispersion`, `verdict-dissent`, `verdict-premortem`, `verdict-weakest-link`, `verdict-analysis-toggle`, `verdict-saw-table`, `verdict-regenerate`.

## Steps
1. `browser_navigate http://localhost:3737`; verify **Discussions** (`tab-discussions`) is selected.
2. Start a discussion (reuse the `new-discussion-*` flow from `discussion-happy-path.md`) with a board-splitting question.
3. `browser_click discussion-continue` until the discussion concludes — `browser_wait_for { ref: discussion-concluded }`. (On a low `maxTurns` it concludes after a round or two.)
4. `browser_wait_for { ref: verdict-card }` — the Verdict card renders **above** the round stream (it lives in `#verdict-slot`, a sibling of `#chat-stream`).
5. `browser_snapshot`. Verify:
   - `verdict-recommendation` is **non-empty** (the integration-boldness "mush" regression is an empty recommendation).
   - `verdict-confidence` shows a verbal band + a percentage (e.g. "likely (60%)").
   - `verdict-dispersion` is present (e.g. "dispersion 25"). On a split board it should be non-trivial, and a "confident but split" chip may appear when mean ≥ 70 and dispersion ≥ 20.
   - `verdict-dissent` lists ≥1 dissenting member (or "No material dissent.").
   - `verdict-premortem` lists ≥1 failure mode (or the no-failure-modes note).
   - `verdict-weakest-link` chip is present (one of frame/alternatives/information/values/reasoning/commitment).
6. If the verdict carries an options×criteria table: `browser_click verdict-analysis-toggle` → `browser_wait_for { ref: verdict-saw-table }`. The SAW table appears; the toggle label flips to "Hide analysis" and `aria-expanded="true"`.
7. `browser_click verdict-regenerate` → the card swaps to a "Synthesizing board verdict…" loading state on `verdict_started`, then refreshes on `verdict_done`. `browser_wait_for { ref: verdict-recommendation }` again.

## Expected observations
- The Verdict card is pinned at the top of the chat view (above round 1), not interleaved in the stream, and survives a `finalizeChat` stream rebuild (it is outside `#chat-stream`).
- `verdict-confidence` reflects the **panel aggregation**, never a self-reported 95% on a visibly split board (confidence is forced from `AggregationResult`, not the model's own number).
- Regeneration is idempotent — clicking `verdict-regenerate` produces a fresh card with the same testids.
- On a legacy discussion with no verdict, the card slot shows a `verdict-regenerate` "Generate Board Verdict" affordance instead.

## Failure modes worth a screenshot
- Empty `verdict-recommendation` after `discussion-concluded` (mush regression — the verdict must force a call).
- `verdict-confidence` shows 95% on a split board (aggregation not wired to dispersion).
- Verdict card missing after `discussion-concluded` (the `finalizeConclusion` hook didn't fire on that conclude path — historically the pre-round-gate conclude path skipped finalize entirely).
- `verdict-saw-table` never appears after toggling (progressive-disclosure wiring broken).

## Pattern C — generate a `@playwright/test` spec from this
Once the deterministic suite is extended, this markdown is the source-of-truth for `tests/e2e/discussion-verdict.spec.ts`. Mock `claude` via the `mock-claude.ts` fixture (returning calibrated member payloads + a verdict payload) so the test is hermetic.
