# Decision Intelligence — Implementation Plan (Gaps 1 · 2 · 3)

**Status:** design → not started. Tracked in `docs/development/CHECKLIST.md` **Phase 9**.
**Research basis (read first):** `docs/research/99-SYNTHESIS.md` + `docs/research/99b-REASONING-MODELS-UPDATE.md`
(21-agent literature sweep on how elite humans and frontier reasoning models actually decide).
Where 99b and 99 differ, **99b wins** (it's reasoning-model-specific).

This is the authoritative build spec for closing the three core gaps that keep `aab` a
*deliberation transcript* rather than a *decision-intelligence tool*:

| Gap | Symptom today | Solution (this doc) |
|-----|---------------|---------------------|
| **1** No synthesis-into-a-recommendation | conclude only flips `completedAt`; `summarize.ts` lists points, never a call | **Board Verdict** pipeline: Frame → Red-team/Pre-mortem → Verdict synthesis |
| **2** Confidence & consensus are theater | `confidence` is uncalibrated self-report; `consensusLevel` = counting the word "agree" (`orchestrator.ts:225`) | **Independent Round 1** + extended member schema + **dispersion/Surprisingly-Popular aggregation** |
| **3** The loop never closes | `Discussion` has no decision/outcome; `DecisionSession.{decision,outcome}` barely wired | **Decision record** + outcome tracking + **Brier calibration ledger** + dashboard + wiki feedback |

**Build order (dependency-driven, NOT gap-number order):** Shared Foundations → **Gap 2** (produces the
honest member signals) → **Gap 1** (the Verdict consumes them) → **Gap 3** (the loop consumes the Verdict).
Everything ships behind `settings.decisionIntelligence.*` flags so each layer can be smoke-tested alone.

---

## 0. Invariants & reasoning-era prompt hygiene (apply to EVERY new prompt)

These come straight from 99b and are non-negotiable for all new LLM calls in this plan:

1. **Thin the scaffolds.** Do NOT inject step-by-step / "first do X then Y" procedures into reasoning
   models — give *goal + context + success criteria + a self-check tail*, then get out of the way
   (Anthropic "prefer general instructions"; OpenAI "avoid CoT prompts"; 2606.09013).
2. **No forced "think step by step."** Avoid the literal word **"think"** on any thinking-OFF path
   (use "evaluate / consider / reason through"). Claude 4.5/4.6 over-trigger on it.
3. **Tone down imperatives.** Replace `CRITICAL: You MUST` with normal "Return …" / "Use … when …".
   4.5/4.6 over-trigger on emphatic caps.
4. **No assistant prefill.** Prefill is removed on Claude 4.6+ (400 error). Keep the existing
   "return ONLY raw JSON, start with `{`" instruction; do not migrate the contract to prefill.
5. **Stakes-gated thinking.** Extended thinking is non-monotonic and can *degrade* judgment
   (overthinking flips correct answers +21%; CoT amplifies bias 12–34%). Spend it on the **analytic
   core** (Verdict synthesis, red-team), withhold on classification (gate/frame/aggregation).
6. **Never weight by trace length/polish.** A thorough-*looking* rationale is not evidence of
   correctness (CoT faithfulness <20%). Confidence comes from **dispersion/consistency**, never from
   "the reasoning looks deep."
7. **Cross-agent, not self-critique.** The red-team MUST be a separate ephemeral agent attacking the
   emerging recommendation — never a member self-critiquing (intrinsic self-correction is
   evidence-negative; self-correction blind spot 64.5%).
8. **Honest framing.** Surface probabilities as **crowd-grade, not expert/superforecaster-grade**.
   Never claim oracle accuracy.

---

## 1. Shared Foundations

### 1.1 Settings — `decisionIntelligence` namespace

Add to `src/storage/types.ts` (`AppSettings` + a new `DecisionIntelligenceSettings` interface +
`DEFAULT_*`). Mirrors the `knowledgeWiki` settings pattern exactly.

```ts
export interface DecisionIntelligenceSettings {
  enabled: boolean;                 // master flag (default true)
  // Gap 2
  independentRound1: boolean;       // round-1 members blind to peers (default true)
  framePass: boolean;               // run the Frame pass before round 1 (default true)
  aggregation: 'surprisingly-popular' | 'confidence-weighted';  // default 'surprisingly-popular'
  calibratedMode: boolean;          // resample members k× for self-consistency (default false — cost)
  calibratedSamples: number;        // k (default 3; only used when calibratedMode)
  // Gap 1
  redTeam: boolean;                 // pre-mortem / red-team pass before verdict (default true)
  chainOfVerification: boolean;     // verify load-bearing claims (default false — Tier 2)
  verdict: boolean;                 // generate the Board Verdict on conclude (default true)
  verdictModel: ClaudeModelAlias | ClaudeModel;   // default 'opus'
  verdictThinkingEffort: 'low' | 'medium' | 'high';  // default 'high'
  // Gap 3
  autoCreateDecision: boolean;      // promote verdict → open Decision on conclude (default true)
  feedOutcomesToWiki: boolean;      // ingest resolved outcomes as pastLessons (default true)
}

export const DEFAULT_DECISION_INTELLIGENCE_SETTINGS: DecisionIntelligenceSettings = {
  enabled: true,
  independentRound1: true, framePass: true, aggregation: 'surprisingly-popular',
  calibratedMode: false, calibratedSamples: 3,
  redTeam: true, chainOfVerification: false, verdict: true,
  verdictModel: 'opus', verdictThinkingEffort: 'high',
  autoCreateDecision: true, feedOutcomesToWiki: true,
};
```

Add `decisionIntelligence?: DecisionIntelligenceSettings;` to `AppSettings` and
`decisionIntelligence: { ...DEFAULT_DECISION_INTELLIGENCE_SETTINGS }` to `DEFAULT_SETTINGS`.
All sub-flags overridable via `aab settings set decisionIntelligence.<key> <value>` (the existing
dotted-key coercion in `src/commands/settings.ts` already supports nested namespaces — verify against
the `knowledgeWiki.*` precedent).

### 1.2 Runner dependency — extended thinking + effort

**Prerequisite (small runner change):** `src/llm/claude-code-runner.ts:runClaude` must accept
`thinking?: 'adaptive' | 'off'` and `effort?: 'low'|'medium'|'high'|'max'` and translate them to the
`claude` CLI flags (adaptive thinking + effort, which replace the deprecated `budget_tokens`). If the
installed `claude` build doesn't support the flags, **degrade silently to no-thinking** (probe once,
cache the result, like `resolveCmdShimToExe`). A new helper centralizes the dial:

```ts
// src/core/discussion/thinking.ts
export interface ThinkingChoice { model: string; thinking: 'adaptive' | 'off'; effort?: 'low'|'medium'|'high'; }
// stakes ∈ door-type/consequence; analyzable ∈ "has a checkable core?"
export function pickThinking(opts: {
  role: 'frame' | 'member' | 'aggregate' | 'redteam' | 'verdict' | 'gate';
  settings: AppSettings; doorType?: 'one-way' | 'two-way'; domainValidity?: 'kind' | 'wicked';
}): ThinkingChoice { /* frame/gate/aggregate → off; member → adaptive medium (high if one-way);
                        redteam → adaptive high; verdict → adaptive (settings.verdictThinkingEffort) */ }
```

### 1.3 New zod schemas (`src/core/parsing/llm-response-schemas.ts`)

Extend `structuredResponsePayloadSchema` (append fields; `.passthrough()` already tolerates extras, so
this is back-compatible — old member files that omit them still parse):

```ts
// appended inside structuredResponsePayloadSchema.object({ ... })
recommendation: z.string().optional(),         // the member's explicit call/stance
probability: boundedNumber(0, 100).optional(), // calibrated, base-rate-anchored (50 discouraged)
referenceClass: z.string().optional(),         // the outside-view base rate invoked
metaPrediction: z.string().optional(),         // what the OTHER members will recommend (Surprisingly-Popular)
whatWouldChangeMyMind: stringArrayFromUnknown.optional(),
pTrue: boundedNumber(0, 1).optional(),         // self-eval P(my rec is right)
abstain: booleanFromUnknown.optional(),
```

New schemas (full shapes below in each gap):
`discussionFramePayloadSchema`, `stanceClusteringPayloadSchema`, `preMortemPayloadSchema`,
`boardVerdictPayloadSchema`. Each follows the existing house style: `.passthrough()`, `boundedNumber`,
`stringArrayFromUnknown`, tolerant preprocessors, exported `z.infer` types.

### 1.4 New domain types (`src/storage/types.ts`)

- Extend `ResponseStructuredData` with the six new optional fields (mirror 1.3).
- Add `DiscussionFrame`, `StanceCluster`, `AggregationResult`, `PreMortem`, `BoardVerdict` (Gap 1),
  `Decision`, `CalibrationRecord` (Gap 3).
- `Discussion` gains `frame?: DiscussionFrame;` and `verdict?: BoardVerdict;` (both optional →
  legacy discussions render fine).

### 1.5 Storage interface additions (`StorageService` + `FsStorageService`)

```ts
// Decisions (one JSON file per decision under decisions/<id>.json — mirrors decision-sessions/)
loadDecisions(): Promise<Decision[]>;
loadDecisionById(id: string): Promise<Decision | null>;
saveDecision(d: Decision): Promise<void>;
updateDecision(d: Decision): Promise<void>;
deleteDecision(id: string): Promise<void>;
// Calibration ledger (append-only JSONL — mirrors token-usage/YYYY-MM-DD.jsonl exactly)
appendCalibrationRecord(rec: CalibrationRecord): Promise<void>;
loadCalibrationRecords(opts?: { since?: string }): Promise<CalibrationRecord[]>;
```

Add `decisions` + `calibration` paths to `src/storage/paths.ts` and create the dirs in the init/ensure
path. `README.md` "Where data lives" table gets two new rows.

---

## 2. GAP 2 — Honest confidence & consensus (the foundation)

> Kills the theater. Produces the calibrated, dispersion-based signals the Verdict (Gap 1) and the
> loop (Gap 3) both consume. **Build this first.**

### 2.1 Independent Round 1 (anti-anchoring — the single biggest accuracy lever, C1)

**Problem:** `startDiscussion` passes `previousResponsesInRound: round1.responses` (the growing array)
to each member, so member *k* sees members *1…k-1* — a sequential reveal that is exactly the
cascade/conformity failure mode.

**Fix:** in round 1 only, members must be **blind** to peers.
- Add `hidePeersInRound?: boolean` to `BuildMessageOptions` (`build-user-message.ts`). When true, the
  "## Other members in this round so far" section is **suppressed** (order/turn math still derives from
  the array length, so numbering is unchanged).
- In `conversation-flow.ts:startDiscussion`, pass `hidePeersInRound: settings.decisionIntelligence?.independentRound1 !== false`.
- Execution can stay sequential (preserves progress events + turn ordering); only the *prompt context*
  is blinded. (Optional later optimization: `Promise.all` the round-1 members for latency — out of scope
  for v1 because it reshuffles `member_thinking` ordering.)
- **Rounds 2+ unchanged for v1** (they still see prior rounds). *Optional sub-chunk (gated, default off):*
  a Delphi "anonymized aggregate" view for rounds 2+ — replace raw `conversationHistory` with a
  round-summary that strips who-said-what. Mark as **2.6 (stretch)**.

### 2.2 Extended member contract (calibrated judgment)

- **Schema:** the six fields from §1.3.
- **`emit-member-agent.ts`:** in `buildAgentBody`, extend the JSON contract block and add a *thin*
  "Calibrated judgment" stanza (NOT a procedure):
  - `recommendation`: your single clearest call.
  - `probability` (0–100) with a **WEP anchor**: "95 = I'd bet my comp; 75 = likely; 55 = lean; 50 =
    genuinely uncertain (avoid as a dodge)." Anchor to a **referenceClass** (the base rate) first.
  - `metaPrediction`: "what will the *other* board members most likely recommend?" (one line).
  - `whatWouldChangeMyMind`: 1–3 falsifiers.
  - `pTrue` (0–1) + `abstain` (true when you lack the info to judge — abstaining is respected, not
    penalized).
  - Close with a self-check tail: "Before returning, check your `probability` against your
    `referenceClass` — if they disagree, fix the number, not the story."
  - Apply hygiene rules 1–4 (thin, no "think", no MUST, no prefill). Regenerate all member files via the
    existing `aab members sync-agents` (one-time migration; hand-edited files without the
    `# AAB:GENERATED` marker are preserved).
- **`run-member.ts`:** map the new fields into `Response.structuredData` (extend the object at
  `run-member.ts:132`). Keep legacy `confidence` for back-compat (treat as a weak prior, never the
  panel number).

### 2.3 Aggregation pass — `src/core/discussion/aggregate.ts` (replaces word-counting)

Three composable pieces, called at Verdict time (Gap 1) and reused to recompute `OrchestratorState`:

1. **`clusterStances(responses, settings, signal)`** — ONE `fastModel` `claude -p`
   (`maxTurns:1`, `allowedTools:[]`, thinking OFF). Input: `[{ name, recommendation, probability }]`.
   Output (`stanceClusteringPayloadSchema`): `{ clusters: [{ label, memberNames[], representativeStance }],
   dissenters: string[] }`. This is semantic-entropy across *members* (meaning, not the word "agree").
2. **`surprisinglyPopular(responses, clusters)`** — **deterministic** (no LLM). Using each member's
   `recommendation` (mapped to a cluster) and `metaPrediction` (mapped to a cluster), pick the cluster
   whose actual endorsement **exceeds** its predicted endorsement — elevates the informed minority
   (Prelec). Falls back to confidence-weighted plurality when meta-predictions are missing.
3. **`aggregateConfidence(responses, winningCluster)`** — **deterministic**:
   - down-shrink each raw `probability` (monotonic, e.g. `50 + (p-50)*0.8`) to counter RLHF
     overconfidence;
   - pool the winning cluster's shrunk probabilities with **mild extremizing** (reduced when the panel
     is small/homogeneous);
   - compute **dispersion** (stdev of member probabilities) and a `lowConfidenceFlag` when
     *high mean + high dispersion* (the dangerous "confident but split" case);
   - map to a **WEP verbal band** (`almost-certain / very-likely / likely / lean / toss-up / unlikely…`).
   - Returns `AggregationResult { panelProbability, verbalBand, winningStance, dispersion,
     lowConfidenceFlag, clusters, surprisinglyPopularStance, method }`.

**`--calibrated` mode (optional, §1.1 `calibratedMode`):** resample each member `k` times (reuse
`runMember`, vary nothing but the call), set per-member confidence = agreement fraction with its own
modal recommendation; gate behind `perCallBudgetUsd`. Off by default (cost).

### 2.4 Kill the word-counting in `orchestrator.ts`

- **Delete** `analyzeConsensus` (line ~225) and `analyzeTopicExploration` (line ~234) string heuristics.
- `updateOrchestratorState` now derives `consensusLevel` from a **recommendation-grouping** of the
  round's responses (group normalized `recommendation` strings; `consensusLevel = largest group / N`).
  This is cheap (no LLM) and runs per round. Full semantic `clusterStances` runs once at Verdict time.
- `topicExploration` is **retired** (or repurposed as cluster-count diversity); `detectRepetition`
  (Jaccard) stays — it's a legitimate cheap signal. `conversationQuality` keeps its weighting but reads
  the new `consensusLevel`.

### 2.5 Tests — Gap 2

**Unit (vitest, `src/core/discussion/__tests__/`):**
- `aggregate.test.ts` — (a) `surprisinglyPopular` elevates the informed minority on the canonical
  Prelec example; (b) `aggregateConfidence` down-shrinks, extremizes, and raises `lowConfidenceFlag`
  on high-mean/high-dispersion; (c) cluster-payload parse tolerance; (d) deterministic fallback when
  `metaPrediction` missing.
- `build-user-message.test.ts` — `hidePeersInRound:true` omits the peers section but keeps
  order/turn numbering.
- `orchestrator.test.ts` (extend) — `consensusLevel` from recommendation grouping; word "agree" no
  longer moves the number.
- `llm-response-schemas.test.ts` (new or extend) — new member fields parse; missing fields tolerated;
  `pTrue` bounds 0–1.
- `emit-member-agent` test (extend `read-member-agent-color.test.ts` neighborhood) — body contains the
  calibrated-judgment fields and the WEP anchor; contains no forced "step by step"/"MUST".

**Integration (mocked `claude` via `tests/fixtures/mock-claude`):**
- round-1 member prompts contain no peer block; aggregation yields a `panelProbability` + `dispersion`;
  orchestrator `consensusLevel` is cluster/recommendation-derived.

**Live CLI smoke (`docs/development/SMOKE_TESTING.md`, external test folder):**
- `aab discuss start "Should we move Globex to usage-based pricing for SMB?"` on a wiki-populated smoke
  workspace → members emit `probability` + `referenceClass` + `metaPrediction`; round-1 spawns show no
  peer context in `--debug`; aggregation prints a calibrated panel band with dispersion; deliberately
  pick a question that splits the board and confirm the `lowConfidenceFlag` fires.

---

## 3. GAP 1 — Board Verdict (synthesis-into-a-recommendation)

> The headline artifact. Consumes Gap 2's aggregation. Runs on **Opus + extended thinking high**
> (the genuine multi-step step — *not* the one-shot haiku `summarize.ts` uses).

### 3.1 Frame pass — `src/core/discussion/frame.ts`

One-shot `claude -p` BEFORE round 1 in `startDiscussion` (model = fastModel, thinking OFF — it's
classification). Output `discussionFramePayloadSchema`:

```ts
{ decision: string;                 // the decision restated crisply
  alternatives: string[];           // 3–7 real options; flag false dichotomies
  criteria: string[];               // what a good answer optimizes for
  heldFixed: string[];              // constraints taken as given
  domainValidity: 'kind' | 'wicked';// fast-feedback domain? (discount confidence if wicked)
  doorType: 'one-way' | 'two-way';  // reversibility (Bezos) — drives stakes + review cadence
  horizon?: string }
```

- Persist on `discussion.frame`. Inject a compact frame block into member messages (new optional
  `frame` field in `BuildMessageOptions`; rendered as "## Decision frame" — alternatives + criteria,
  ≤600 chars). This catches the #1 Decision-Quality failure (wrong problem) and feeds the thinking dial
  (`doorType`) and the wicked-domain confidence discount.
- Gated by `decisionIntelligence.framePass`. Deterministic fallback: `decision = question`,
  `alternatives = []`, `doorType = 'two-way'`, `domainValidity = 'wicked'`.

### 3.2 Red-team / Pre-mortem pass — `src/core/discussion/red-team.ts`

A **separate ephemeral agent** (NOT a member — cross-agent per C4), run after the final round, before
the Verdict. `claude -p` with `allowedTools: ['WebSearch','WebFetch','Read','Grep','Glob']`, thinking
high, `addDirs:[workspaceRoot]` (wiki access). Prompt (thin, goal-framed):
- prospective hindsight: "It is 12 months from now and acting on the leading recommendation went
  badly. Working back from that failure, what most plausibly caused it?"
- strongest case *against* the leading recommendation (steelman the opposition);
- **Key Assumptions Check**: list the load-bearing assumptions and tag each `solid | caveated | unsupported`;
- must **substantiate** each failure mode against the wiki/web (no ungrounded doom).

Output `preMortemPayloadSchema`:
```ts
{ failureModes: [{ mode, mitigation, earlyWarningSignpost }];
  keyAssumptions: [{ assumption, status: 'solid'|'caveated'|'unsupported' }];
  strongestCounterCase: string }
```
Gated by `decisionIntelligence.redTeam`. Its output is fed verbatim into the Verdict and preserved in
the Verdict's `dissent`/`premortem` sections even if outvoted.

### 3.3 Chain-of-Verification pass (optional, Tier 2) — `src/core/discussion/verify-claims.ts`

When `chainOfVerification`: extract the load-bearing factual/quantitative claims from the draft Verdict,
verify each in a **separate grounded call** (no draft in context), tag `verified | unverified`. Populates
the Verdict's `verifiedClaims` / `unverifiedClaims`. This is the home of honest quantification (lever ⑤)
— a confident-looking EV must not be presented as truth.

### 3.4 Board Verdict synthesis — `src/core/discussion/verdict.ts`

Mirrors `summarize.ts` structure (prompt builder → `runClaude` → `safeParseJSONWithSchema` →
deterministic fallback → token log) but:
- **Model:** `verdictModel` (default opus) + `thinking: adaptive, effort: verdictThinkingEffort`.
- **Quote-first MoA trace-level synthesis** — the prompt feeds each member's *full* response (not a
  vote), the `AggregationResult` (panel probability, clusters, surprisingly-popular winner, dispersion),
  the `frame`, and the `PreMortem`. "Synthesize over the rationales; do not tally votes."
- **Forces a recommendation + confidence** (defeats the integration–boldness "balanced mush" failure,
  CEO-Bench).
- Self-check tail: "Before returning, verify the recommendation survives the strongest dissent and the
  pre-mortem's `unsupported` assumptions; if it doesn't, lower the confidence or change the call."

Output `boardVerdictPayloadSchema` → `BoardVerdict`:
```ts
{ frameEcho: { decision; doorType; domainValidity };
  recommendation: string;          // the call, one sentence (Rumelt: diagnosis → policy → action)
  rationale: string;
  alternatives: [{ label; whatMustBeTrue: string }];          // DQ alternatives
  evaluation?: { criteria: [{ name; weight }];                // SAW table (progressive-disclosure UI)
                 matrix: number[][]; weightedTotals: Record<string, number>;
                 weightSensitivityNote: string };
  confidence: { panelProbability: number; verbalBand: string; // from Gap 2 aggregation, NOT self-report
                dispersion: number; basis: string };
  dissent: [{ memberName; position; grounds; survivedCrossExam: boolean }];  // preserved verbatim
  premortem: { failureModes: [{ mode; mitigation; earlyWarningSignpost }] };
  scenarios?: [{ name; robustRecommendation: boolean }];
  whatWouldChangeThis: string[];   // the falsification signals to watch (feeds Gap 3 signalsToWatch)
  verifiedClaims?: string[]; unverifiedClaims?: string[];
  commitment: { owner?: string; triggers: string[] };
  weakestLink: { element: 'frame'|'alternatives'|'information'|'values'|'reasoning'|'commitment'; note };
  decisionQualitySelfRating: number;  // 0–100, PROCESS quality (separate from outcome — anti-resulting)
  generatedAt: string }
```

### 3.5 Conclusion pipeline refactor (the integration point)

Today three conclude paths call `maybeAutoIngestOnConclude`, **but the `continueDiscussion` pre-round-
gate conclude path (`conversation-flow.ts:428`) returns early WITHOUT it** — an existing inconsistency.
Centralize:

```ts
// src/core/discussion/finalize.ts
export async function finalizeConclusion(discussion, members, settings, storage, opts?): Promise<void> {
  // 1. ensure summary (existing autoSummarization logic moves here)
  // 2. if decisionIntelligence.verdict → aggregate (Gap 2) → red-team (3.2) → verdict (3.4) → persist
  //    (each wrapped in try/catch; a failure never blocks conclude)
  // 3. if autoCreateDecision → promote to an open Decision (Gap 3 §4.3)
  // 4. maybeAutoIngestOnConclude(...)  (existing — now also ingests the verdict)
}
```
Call `finalizeConclusion` from **all four** conclude points (start, continue post-round, continue
gate-conclude, follow-up). This fixes the gate-path auto-ingest gap *and* wires the Verdict uniformly.
For the web server, emit `verdict_started` / `verdict_done` WS events so the UI streams it; for the CLI,
run it synchronously under the existing spinner.

### 3.6 CLI + REST/WS + UI

- **CLI:** `aab discuss verdict <id> [--force] [--json]` — on-demand (re)generate for any discussion,
  including legacy ones (`src/commands/discuss.ts`, mirror the `summarize` subcommand). Render the Verdict
  **at the top** of `aab discuss show` (`render-discussion.ts`) and `aab discuss export`
  (`render-discussion-markdown.ts`) — recommendation + confidence band + dissent + weakest link;
  options×criteria table in show only when present.
- **REST:** `POST /api/discussions/:id/verdict` (regenerate); include `verdict` + `frame` in the
  discussion GET payload (`src/gui/server.ts`).
- **WS:** `verdict_started`, `verdict_done` (and `verdict_failed`). Add to the discussion event family
  near `discussion_completed`.
- **UI (`gui/app.js`):** a pinned **Board Verdict card** at the top of a concluded discussion's chat
  view — recommendation (bold), confidence band + dispersion bar, "Dissent" list, "Pre-mortem" list,
  "What would change this", `weakestLink` chip, and the options×criteria SAW table **behind a
  "Show analysis" toggle** (progressive disclosure for non-technical execs). New `data-testid`s:
  `verdict-card`, `verdict-recommendation`, `verdict-confidence`, `verdict-dispersion`,
  `verdict-dissent`, `verdict-premortem`, `verdict-weakest-link`, `verdict-analysis-toggle`,
  `verdict-saw-table`, `verdict-regenerate`.

### 3.7 Tests — Gap 1

**Unit:** `frame.test.ts` (parse, kind/wicked + door-type defaults, fallback); `red-team.test.ts`
(pre-mortem + key-assumptions structure; cross-agent — never reuses a member slug); `verdict.test.ts`
(prompt includes frame + full member responses + aggregation + pre-mortem; parse + deterministic
fallback from summary+aggregation; **forces a non-empty `recommendation`**); schema tests for the three
new payload schemas; `finalize.test.ts` (all four conclude paths invoke `finalizeConclusion` exactly
once; verdict failure does not block conclude/save).

**Integration (mocked claude):** conclude → `discussion.verdict` persisted with a recommendation +
calibrated confidence; `aab discuss show` prints the verdict block first; `--force` regenerates.

**Live CLI smoke:** conclude a real split-board discussion → Verdict has a clear recommendation, a
panel band that reflects the dispersion (not 95%), a populated pre-mortem with early-warning signposts,
and a named `weakestLink`; `aab discuss verdict <id> --force` regenerates; `export --md` shows the
Verdict at the top.

**Playwright MCP walk test** → `docs/specs/discussion-verdict.md`:
- Pre: `aab ui` running; a workspace where a discussion can conclude (low `maxTurns`, `enableUserInteraction:false`).
1. `browser_navigate http://localhost:3737`; select `tab-discussions`.
2. Start a discussion (reuse the `new-discussion-*` flow from `discussion-happy-path.md`).
3. `browser_click discussion-continue` until `browser_wait_for { ref: discussion-concluded }`.
4. `browser_wait_for { ref: verdict-card }` — the Verdict card renders **above** the round stream.
5. `browser_snapshot` — verify `verdict-recommendation` is non-empty, `verdict-confidence` shows a
   verbal band + %, `verdict-dispersion` present, `verdict-dissent` lists ≥1 item (or "no material
   dissent"), `verdict-premortem` lists ≥1 failure mode, `verdict-weakest-link` chip present.
6. `browser_click verdict-analysis-toggle` → `browser_wait_for { ref: verdict-saw-table }` (options×criteria).
7. `browser_click verdict-regenerate` → `verdict_started` then `verdict_done`; card refreshes.
- Failure screenshots: empty `verdict-recommendation` (integration-boldness mush regression);
  `verdict-confidence` shows 95% on a visibly split board (aggregation not wired to dispersion);
  verdict card missing after `discussion-concluded` (finalize hook not firing on that conclude path).

---

## 4. GAP 3 — Close the loop (Decision record · outcomes · calibration · dashboard)

> Turns advice into a learning system — the durable moat (per R4, structure + auditability + learning
> is what justifies the panel at all, since at matched compute one Opus ≥ a debating panel).

### 4.1 `Decision` domain type (`src/storage/types.ts`)

```ts
export interface Decision {
  id: string;
  source: { discussionId?: string; decisionSessionId?: string };
  title: string;
  decisionText: string;                 // the actual call the user committed to
  doorType: 'one-way' | 'two-way';
  domainValidity: 'kind' | 'wicked';
  verdictRecommendation?: string;       // snapshot of the verdict's call
  confidenceAtDecision?: { panelProbability: number; verbalBand: string };
  signalsToWatch: string[];             // from verdict.whatWouldChangeThis
  status: 'open' | 'acted' | 'resolved';
  outcome?: 'succeeded' | 'partial' | 'failed' | 'learning';
  outcomeNotes?: string;
  decisionQualityRating?: number;       // 0–100 PROCESS quality, captured at decision time; NEVER
                                        // overwritten by outcome (anti-"resulting", Annie Duke)
  brierScore?: number;                  // computed at resolve
  perMemberBrier?: Record<string, number>;
  reviewDueAt?: string;                 // door-type drives cadence: one-way → soon; two-way → later
  decidedAt?: string; resolvedAt?: string; createdAt: string; updatedAt: string;
}

export interface CalibrationRecord {   // appended JSONL on resolve (mirrors TokenUsageLog plumbing)
  id: string; decisionId: string; discussionId?: string;
  panelProbability: number; doorType: 'one-way'|'two-way';
  decidedAt: string; resolvedAt: string;
  outcome: 'succeeded'|'partial'|'failed'|'learning';
  brier: number; logScore: number;
  perMember?: Record<string, { probability: number; brier: number }>;
  createdAt: string;
}
```

### 4.2 Scoring — `src/core/decisions/scoring.ts`

- `outcomeToBinary`: `succeeded → 1`, `failed → 0`, `partial → 0.5`, `learning → excluded` (don't score).
- `brier(p, y) = (p - y)^2`; `logScore(p, y) = -(y·ln p + (1-y)·ln(1-p))` (clamp p∈[ε,1-ε]).
- `brierSkillScore(brier, baseRate)` vs a naive base-rate forecast.
- per-member Brier from each member's `probability` (from `structuredData`) vs the outcome.
- **Anti-resulting invariant (unit-tested):** `decisionQualityRating` is read-only after creation; the
  outcome resolver writes `outcome`/`brierScore` but MUST NOT touch `decisionQualityRating`.

### 4.3 Promotion + lifecycle

- **Auto-create on conclude** (in `finalizeConclusion`, gated by `autoCreateDecision`): build an `open`
  Decision from the Verdict (`decisionText = verdict.recommendation`, `signalsToWatch =
  verdict.whatWouldChangeThis`, `doorType` from frame, `decisionQualityRating =
  verdict.decisionQualitySelfRating`, `reviewDueAt` = now + (one-way ? 14d : 60d)).
- **Coach wiring:** the existing `aab coach decide <session> <decision>` (`src/commands/coach.ts`) also
  creates a linked `Decision` (`source.decisionSessionId`).
- **Resolve:** `aab decide outcome <id> <succeeded|partial|failed|learning> [--notes "…"]` →
  set `outcome`/`resolvedAt`/`status='resolved'` → compute Brier (4.2) → `appendCalibrationRecord` →
  if `feedOutcomesToWiki`, ingest a `decision_outcome` user-fact (new `UserInputKind` in
  `wiki-merge.ts`) so the outcome becomes a wiki `pastLessons`-style page the planner + members honor.

### 4.4 CLI

```
aab decide list [--status open|acted|resolved] [--json]        # the portfolio
aab decide show <id>
aab decide record <id> "<decision text>"                       # open → acted (you committed)
aab decide outcome <id> <succeeded|partial|failed|learning> [--notes "…"]   # acted → resolved + score
aab decide from-discussion <id>                                # manual promote (if auto disabled / legacy)
aab decide review                                              # decisions past reviewDueAt or stalled
aab decide calibration [--since YYYY-MM-DD]                    # running Brier + reliability buckets
```

### 4.5 REST/WS + UI

- **REST:** `/api/decisions` (GET list, POST create), `/api/decisions/:id` (GET/PATCH/DELETE),
  `/api/decisions/:id/outcome` (POST resolve), `/api/decisions/calibration` (GET).
- **WS:** `decision_created`, `decision_updated`, `decision_resolved`.
- **UI — new "📊 Decisions" sidebar tab (`gui/app.js`):**
  - portfolio table/columns by status (open / acted / resolved) with door-type + confidence-band badges
    and a **review-due / stalled** flag;
  - **calibration reliability curve** (panel-probability buckets vs actual success rate — the "are we
    well-calibrated?" chart) + headline **Brier** and **decision velocity**;
  - **per-member calibration leaderboard** (who's actually been right);
  - record-outcome modal (`succeeded/partial/failed/learning` + notes), with the **decision-quality
    rating shown separately** and explicitly labeled "process, not outcome (don't punish good calls that
    drew bad luck)";
  - reverse-links: each decision → its source discussion/verdict; each concluded discussion's Verdict
    card gets a "Track as decision" affordance / shows its linked decision.
  - `data-testid`s: `tab-decisions`, `decisions-portfolio`, `decision-row-<shortId>`,
    `decision-status-<status>`, `decision-outcome-btn`, `decision-outcome-modal`,
    `decision-outcome-<value>`, `decision-quality-rating`, `calibration-curve`, `calibration-brier`,
    `decision-velocity`, `member-calibration-leaderboard`, `decision-source-link`.

### 4.6 Tests — Gap 3

**Unit:** `scoring.test.ts` (Brier/log/partial=0.5/learning-excluded/BSS/per-member; **anti-resulting**:
quality rating survives outcome resolution); `decisions-store.test.ts` (round-trip, status transitions,
calibration JSONL append/load mirrors token-usage); `promote.test.ts` (verdict → open Decision mapping;
`reviewDueAt` cadence by door-type).

**Integration (mocked claude + temp storage):** conclude → open Decision created; `record` → acted;
`outcome succeeded` → resolved + calibration record appended + (mock) wiki ingest fired; `calibration`
aggregates buckets correctly.

**Live CLI smoke:** conclude a discussion (Verdict + auto-Decision) → `aab decide list` shows the open
decision → `aab decide record … "Ship usage-based for SMB"` → `aab decide outcome … partial --notes
"…"` → confirm `calibration/<date>.jsonl` got a row with a computed Brier, `aab decide calibration`
renders the reliability buckets, and (wiki on) a `decision_outcome` page was created under `wiki/`.

**Playwright MCP walk test** → `docs/specs/decisions-dashboard.md`:
1. `browser_navigate http://localhost:3737`; `browser_click tab-decisions`.
2. `browser_wait_for { ref: decisions-portfolio }`; verify ≥1 `decision-row-<shortId>` with
   `decision-status-open` (auto-created from a concluded discussion).
3. `browser_click decision-source-link` → lands on the source discussion's `verdict-card` (reverse-link).
4. Back to Decisions; `browser_click decision-outcome-btn` → `decision-outcome-modal` opens; verify
   `decision-quality-rating` is shown and labeled separate from outcome.
5. `browser_click decision-outcome-succeeded`; submit → `decision_resolved` WS; row moves to
   `decision-status-resolved`.
6. `browser_wait_for { ref: calibration-curve }`; verify `calibration-brier`, `decision-velocity`, and
   `member-calibration-leaderboard` render and update.
- Failure screenshots: outcome resolution overwrites/blanks `decision-quality-rating` (resulting
  regression); calibration curve empty after a resolve (ledger not appended); source-link 404 (reverse
  link broken).

---

## 5. Sequencing, flags & rollout

1. **Shared Foundations** (§1) — settings, runner thinking, schemas, types, storage, paths. Ship + test
   in isolation (no behavior change while `enabled` defaults gate the rest).
2. **Gap 2** (§2) — independent round 1 + member schema + aggregation + kill word-counting. Smoke alone.
3. **Gap 1** (§3) — frame + red-team + verdict + `finalizeConclusion` refactor + UI. Smoke alone.
4. **Gap 3** (§4) — decisions + scoring + ledger + dashboard + wiki feedback. Smoke alone.

Every layer is independently flag-gated, so a partial ship is always safe. Defaults are ON (per the
"quality > cost" standing priority) but a user can `aab settings set decisionIntelligence.enabled false`
to fully revert to today's behavior.

### Cost / latency budget
A concluded discussion now adds: 1 frame call (cheap, conclude-independent — it's at *start*),
1 aggregation cluster call (haiku), 1 red-team call (opus, thinking), 1 verdict call (opus, thinking),
optional CoV. Mitigations: stakes-gated thinking (§1.2), all gated by flags, **only on conclude**, web
runs them in the background with WS progress. Document the added per-conclude cost in `SMOKE_TESTING.md`.

### Back-compat
- Legacy discussions: no `frame`/`verdict` → UI/CLI render gracefully; `aab discuss verdict <id>`
  generates one on demand (frame falls back to `decision = question`).
- Member files: `aab members sync-agents` re-emits with the calibrated contract; hand-edited files
  (marker removed) are preserved and simply omit the new fields (schema tolerates).
- `summarize.ts` stays (the Verdict supersedes it for decision-making, but the summary still feeds
  auto-ingest + catch-up).

### Verification gate (per repo law)
- CLI changes → live CLI smoke from the external test folder (`SMOKE_TESTING.md`) — **mandatory**.
- UI changes (`gui/`, `src/gui/server.ts`) → Playwright MCP smoke (`PLAYWRIGHT_MCP.md`) — **mandatory**.
- New `docs/specs/{discussion-verdict,decisions-dashboard,calibrated-confidence}.md` walk specs added to
  the registry and exercised live before each gap is marked ✅.

---

## 6. New files & touch-list (quick index)

**New:** `src/core/discussion/{thinking,aggregate,frame,red-team,verdict,finalize}.ts`,
`src/core/discussion/verify-claims.ts` (Tier 2), `src/core/decisions/{scoring,promote}.ts`,
`src/commands/decide.ts`, `docs/specs/{discussion-verdict,decisions-dashboard,calibrated-confidence}.md`,
plus `__tests__` siblings for each.
**Touched:** `src/core/parsing/llm-response-schemas.ts`, `src/storage/types.ts`,
`src/storage/fs-storage-service.ts`, `src/storage/paths.ts`, `src/core/discussion/{build-user-message,
run-member,orchestrator,conversation-flow}.ts`, `src/agents/emit-member-agent.ts`,
`src/core/discussion/summarize.ts` (extract shared participation helper),
`src/ui/{render-discussion,render-discussion-markdown}.ts`, `src/commands/{discuss,coach,settings,cli}.ts`,
`src/llm/claude-code-runner.ts` (thinking/effort), `src/gui/server.ts`, `gui/app.js`, `gui/style.css`,
`src/core/prompts/wiki-merge.ts` (`decision_outcome` kind), `README.md`, `CHANGELOG.md` (+ changeset).
