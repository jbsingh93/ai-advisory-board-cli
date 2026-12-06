# `docs/specs/decisions-dashboard.md` — Decisions dashboard (Phase 9 Gap 3)

**Phase:** 9 (Decision Intelligence) — Chunk 3 (close the loop).
**Surface:** `data-testid="tab-decisions"` sidebar → portfolio + calibration dashboard.
**Endpoints:**
- `GET /api/decisions` → tracked decision portfolio.
- `POST /api/decisions/:id/outcome` → resolve decision and append calibration when outcome is scorable.
- `GET /api/decisions/calibration` → Brier, reliability buckets, velocity, per-member leaderboard.
- WebSocket `/ws` streams `decision_created`, `decision_updated`, `decision_resolved`.

## Pre-conditions
- `aab ui` running on http://localhost:3737.
- Workspace has at least one concluded discussion with a Board Verdict, so `finalizeConclusion` auto-created an open Decision.
- Decision Intelligence defaults are ON (`decisionIntelligence.enabled` and `.autoCreateDecision`).

**`data-testid` references:** `tab-decisions`, `decisions-portfolio`, `decision-row-<shortId>`, `decision-status-<status>`, `decision-outcome-btn`, `decision-outcome-modal`, `decision-outcome-<value>`, `decision-quality-rating`, `calibration-curve`, `calibration-brier`, `decision-velocity`, `member-calibration-leaderboard`, `decision-source-link`.

## Steps
1. `browser_navigate http://localhost:3737`; `browser_click tab-decisions`.
2. `browser_wait_for { ref: decisions-portfolio }`. Verify at least one `decision-row-<shortId>` exists and an open row includes `decision-status-open`.
3. Click `decision-source-link`. Verify navigation lands on the source discussion and `verdict-card` is visible.
4. Return to Decisions with `browser_click tab-decisions`.
5. Click `decision-outcome-btn`. Verify `decision-outcome-modal` opens and `decision-quality-rating` is visible as a process-quality value separate from outcome.
6. Click `decision-outcome-partial` or `decision-outcome-succeeded`. Wait for `decision_resolved`; verify the row moves to `decision-status-resolved`.
7. Verify `calibration-curve`, `calibration-brier`, `decision-velocity`, and `member-calibration-leaderboard` render and update.

## Expected observations
- Outcome resolution does not overwrite or hide `decision-quality-rating`.
- The calibration summary updates after a scorable outcome (`succeeded`, `partial`, `failed`). `learning` is accepted but excluded from Brier/log scoring.
- Source links use the original discussion id and open the same discussion chat/verdict, not a duplicate discussion.

## Failure modes worth a screenshot
- `decision-quality-rating` changes, blanks, or disappears after recording an outcome (anti-resulting regression).
- `calibration-curve` remains empty after a scorable resolve (ledger append or summary failed).
- `decision-source-link` 404s or opens the wrong discussion.
- Resolved row remains under `decision-status-open`/`decision-status-acted` after the `decision_resolved` event.

## Pattern C — generate a `@playwright/test` spec from this
Use the seeded workspace fixture and mock `claude` so a concluded discussion produces a deterministic verdict and auto-created decision. Resolve via the UI and assert the calibration endpoint returns one JSONL-backed record.
