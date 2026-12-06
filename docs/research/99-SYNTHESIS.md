# Decision-Intelligence Research — Master Synthesis

**What this is.** The integrated output of a 14-agent literature sweep on how the world's
best *humans* and the best *LLM systems* analyze, reason, and decide — turned into a concrete,
citation-grounded blueprint for upgrading AAB into a genuine decision-intelligence tool.
Raw per-angle findings live in `raw-findings/{human,llm,community}/`; arXiv digests in
`raw-findings/arxiv/results/`; the orchestration plan in `raw-findings/00-research-plan.md`.

**The 6 product levers this maps onto:** (1) synthesized **Board Verdict**, (2) honest
**confidence/calibration**, (3) adversarial **red-team/pre-mortem**, (4) **closing the loop**
(outcome tracking & learning), (5) **quantification**, (6) real decision **methods** in reasoning.

> **⚠ Read alongside `99b-REASONING-MODELS-UPDATE.md`.** This synthesis is grounded mostly in
> *pre-reasoning* models. A follow-up 7-agent fleet re-tested every conclusion below against the
> **test-time-compute era** (Opus 4.x extended thinking, o1/o3, DeepSeek-R1). The architecture
> survives and several conclusions strengthen, but three things change: **thin the method
> *scaffolds* too** (C5 — don't inject step-by-step into reasoning models), **make thinking a
> stakes-gated dial** (consequence × analyzability), and **position the panel as
> structure/auditability/diversity, not raw accuracy vs one deep-thinking Opus call.** Where 99b
> and this doc differ, **99b wins** (it's newer-model-specific).

---

## 0. The one-paragraph thesis

The single most important thing the research says — independently re-derived by the human
group-decision literature, the LLM multi-agent literature, and practitioners in the wild — is
this: **AAB's current shape (members read each other's answers sequentially, "consensus" is the
word "agree" counted, confidence is an uncalibrated self-report) is precisely the failure mode
the science warns against.** It manufactures *conformity that feels like agreement and inflates
confidence without improving accuracy.* The fix is a different pipeline: **independent first,
aggregate smartly, deliberate in a structured way, attack adversarially, then synthesize a
calibrated, auditable Verdict — and score it against reality over time.** Everything below is
that pipeline, grounded in sources.

---

## 1. Methodology & honesty about the sweep

- **14 subagents**, deliberately non-overlapping angles (8 human-decision, 5 LLM-science, 1
  community). Each did web + arXiv + community research and wrote a findings file.
- **arXiv client** (`raw-findings/arxiv/arxiv_query.py`, stdlib Python, tested) pulled **46
  query digests** (~1,500+ abstracts triaged across the fleet). ~250 distinct sources cited
  across the 14 files (~180 arXiv IDs + primary books/HBR/vendor docs + community threads).
- **Known limitations (recorded for integrity):** (a) the fleet **saturated arXiv's shared
  rate limit** — agents #12/#13 hit sustained HTTP 429 and backfilled via web/abstract pages;
  (b) **direct Reddit fetch was blocked** in-environment, so the community agent substituted
  Hacker News (algolia API), practitioner blogs, and LessWrong — same signal, attributable
  quotes, but lighter on Reddit specifically; (c) several IC primary PDFs (ICD-203, Kent)
  403'd and were recovered via mirrors. None of this changes the conclusions, which are
  heavily corroborated across independent angles.

---

## 2. Convergent findings (ranked by how many independent agents reached them)

These are the load-bearing conclusions. The more independent angles that hit the same wall,
the more we should trust it.

### C1 — Independence before aggregation (★ strongest convergence: agents 1,2,8,10,11,12,14)
Seeing peers' answers *before* committing your own narrows diversity and **inflates confidence
without improving accuracy** (Lorenz et al., PNAS 2011). For **binary decisions specifically —
AAB's actual output** — discussion-then-vote can make accuracy *worse* (Becker et al.,
arXiv:2104.11300). The LLM literature re-derived this exactly: conformity is ~29% of answer
flips and **57–77% of them go correct→wrong** (arXiv:2606.00820); councils suffer "artificial
consensus" (arXiv:2604.26561); even **vacuous** reasoning persuades agents to adopt errors;
deliberation can *degrade* LLM forecasts (arXiv:2512.22625). Practitioners agree (Cognition
"Don't Build Multi-Agents"; confidence compounds badly — three 90%-confident agents ≈ 42%).
**→ Round 1 must be blind/parallel; reveal only an anonymized aggregate from round 2+ (Delphi).**

### C2 — Confidence must be a consistency/dispersion signal, not self-report (agents 2,3,8,11,12,14)
RLHF models are **systematically overconfident** when asked for a number, and it doesn't vanish
with scale (arXiv:2306.13063, AUROC ~0.52–0.605, no method dominates). Worse, stated confidence
and stated reasoning are often **unfaithful** — Claude 3.7 verbalizes a decisive hint only ~25%
of the time (arXiv:2505.05410; Turpin arXiv:2305.04388, up to −36% accuracy under hidden bias).
What *is* reliable is **behavioral consistency**: self-consistency agreement fraction
(arXiv:2203.11171) and **semantic entropy** (arXiv:2302.09664 → Nature 2024). And **model
disagreement predicts error better than self-reported confidence** (forecasting agent).
**→ Derive confidence from (a) cross-member dispersion and (b) resampling agreement; never
mean-pool raw 0–100s; shrink toward 50%; display a frequency that survived challenge.**

### C3 — Replace word-count consensus with real aggregation (agents 3,8,11)
"Consensus = count of 'agree'" measures conformity, not correctness. Three superior rules:
- **Surprisingly-Popular** (Prelec, Nature 2017): ask each member their answer **and a
  meta-prediction of others' answers**; pick the option **more endorsed than predicted** —
  elevates the informed minority. −21% to −24% error vs majority/confidence vote.
- **Extremized pooling** for probabilities (plain averaging is provably under-confident),
  reduced when members are correlated/homogeneous.
- **Aggregate at the premise/reasoning level, not the conclusion** — proposition-wise majority
  can be logically inconsistent (discursive dilemma; judgment-aggregation theory). This is also
  the LLM "**aggregation paradox**"/Mixture-of-Agents result: synthesizing over **full reasoning
  traces** beats voting and can recover the right answer even when all agents agree *wrongly*
  (arXiv:2605.29116, 2406.04692). "The unit of aggregation is the reasoning trace, not the answer."

### C4 — Adversarial critique must be cross-agent + grounded, never same-model self-critique (agents 1,6,7,9,13)
The **pre-mortem** ("assume it failed in 12 months — why?") is the best-validated debiasing tool
(~30% better failure identification; Klein). But **intrinsic self-correction is evidence-negative**:
"LLMs Cannot Self-Correct Reasoning Yet" (arXiv:2310.01798), self-correction blind spot 64.5%
(arXiv:2507.02778), Reflexion memory confabulation (arXiv:2605.29463), Self-Refine gains mostly
stylistic. What works is a **different role attacking different output with external grounding**.
The IC formalizes the procedures: ACH (rank hypotheses by fewest inconsistencies — seek
*disproof*), Key Assumptions Check, Team A/Team B, devil's advocacy.
**→ A dedicated red-team/pre-mortem pass run by a separate agent, required to substantiate each
risk via wiki/web; its dissent preserved verbatim even if outvoted.**

### C5 — Rigor lives in the METHOD, not the persona (agents 4,5,9,12,13)
Assigning an expert persona **does not reliably improve objective accuracy** (clean study:
162 personas × 2,410 Qs × 9 models — gains "might largely be random", arXiv:2311.10054).
Free-form CoT helps math/symbolic, **not prose judgment** ("To CoT or not to CoT",
arXiv:2409.12183 — CoT ≈ direct answer on MMLU unless there's an `=`). **But** personas remain
valuable as **diversity/framing generators** (C1/C6 need diversity). Resolution: **thin persona
for voice + diversity; thick *named method scaffold* for rigor** (Self-Discover-style menu:
pre-mortem, base-rate, expected-value, 2nd-order, inversion, four-filters).

### C6 — Diversity is half the accuracy equation, and must be ENGINEERED (agents 8,10,12)
Page's Diversity Prediction Theorem: collective error = avg individual error − diversity.
A weak persona *drags the panel*; diversity (not headcount) is the gain (arXiv:2410.12853).
In LLM councils, prompt-level persona differences are **not enough** — architectural
heterogeneity (different *models*) cut artificial consensus 70.9%→46.1% (arXiv:2604.26561).
**→ Vary model/temperature per persona where possible; warn on too-similar panels; report a
diversity score.** (Caveat: the diversity-prediction *theorem*'s empirical predictiveness is
contested — Fontanari — so lean on *smart aggregation*, not raw averaging.)

### C7 — Close the loop with proper scoring + decision≠outcome (agents 1,3,4,5,14)
The thing that converts "advice theater" into a system practitioners trust: **log the verdict's
probability + date, resolve the outcome, score it** (Brier / log score; Brier Skill Score vs a
base rate), build a reliability curve, and **weight historically-better-calibrated members more**.
Calibration only improves with **feedback + practice** (Tetlock: ~0.166 Brier for trained
superforecasters vs ~0.259). Critically, separate **decision quality (process, given what was
known)** from **outcome quality (luck)** — Annie Duke's "resulting" — so the coach never
punishes a sound call that drew a bad card.

### C8 — Structure the Verdict on Decision Quality's 6 elements + weakest link (agents 4,5,6,7)
The off-the-shelf normative template (Spetzler/SDG): **Frame → Alternatives (push 4–7, kill
false dichotomies) → Information-with-ranges → Values/risk-appetite → Reasoning (EV/EU,
sensitivity) → Commitment**, and the decision is **only as strong as its weakest link** — which
the orchestrator should *name*. Add: **Value of Information** to drive the clarifying-question
gate (ask only about uncertainties that could *flip the recommendation*; EVPI upper-bounds it);
**reversibility tagging** (Bezos Type-1/2 → review cadence); **kind-vs-wicked validity gate**
(discount confidence where no fast-feedback loop exists — true for most strategy *and* for LLM
"intuition"); **standardized probability language** that separates *likelihood* from *confidence*
(ICD-203 / Kent's Words of Estimative Probability).

---

## 3. What the research says NOT to do (anti-overclaim guardrails)

- **Don't claim "superforecaster/expert-level."** LLM ensembles ≈ the human crowd but
  materially **lag elite experts** (Halawi Brier 0.179 vs crowd 0.149; o3 0.135 vs experts
  0.023). Position AAB as a *disciplined crowd*, not an oracle.
- **Don't trust "thorough-looking" reasoning as correctness.** CoT faithfulness isn't
  guaranteed; never set confidence *because* the rationale looks deep.
- **Don't run same-model self-refine loops on members** — evidence-negative.
- **Don't add deliberation rounds freely** — more rounds → drift/sycophancy; subjective tasks
  drift 76–89%. Gate on real disagreement and cap (iMAD: trigger only when useful, −92% tokens,
  +13.5% acc).
- **Don't use full AHP** (rank reversal, arbitrary 1–9 scale) — use transparent weighted-sum
  (SAW) with a weight-sensitivity note.
- **Don't over-rely on personas for accuracy** — they're for diversity/voice.
- **Claude-specific:** prefilling is removed on 4.6+ (the "prefill `{`" JSON hack is dead — use
  structured outputs); thinking is adaptive ("think deeply" beats rigid step lists).

---

## 4. The blueprint — a redesigned discussion → verdict pipeline

Each stage cites the convergent finding(s) that justify it. This supersedes the linear flow in
`conversation-flow.ts` (start → members-read-each-other → orchestrator → summary).

```
[0] FRAME PASS  (orchestrator, 1-shot, no persona)                         ── C8, C5
     restate the decision · enumerate 4–7 alternatives (flag false dichotomy) ·
     name criteria · what's held fixed · classify domain kind|wicked ·
     classify reversibility one-way|two-way. Persist a `frame` object.

[1] INDEPENDENT ROUND 1  (all members in PARALLEL, BLIND to each other)    ── C1, C2, C5, C6
     each emits the extended structured response (see §5 schema):
     recommendation · probability(base-rate-anchored) · referenceClass ·
     80% range on key quantity · keyAssumptions · whatWouldChangeMyMind ·
     metaPrediction(what others will say) · pTrue · abstain.
     [optional --calibrated]: resample each member k=3–5×; confidence = agreement fraction.

[2] AGGREGATION PASS  (orchestrator, trace-level / MoA — not vote-count)   ── C2, C3
     semantic-cluster member stances (meaning, not the word "agree") ·
     compute Surprisingly-Popular winner (answer > predicted) ·
     extremized confidence-weighted pooling · report dispersion + dissent list.

[3] STRUCTURED DELIBERATION  rounds 2+  (Delphi; gated + capped)           ── C1, C3, C4
     members see the ANONYMIZED aggregate (never raw who-said-what) and re-estimate ·
     "truth/strong-view-last" ordering · orchestrator withholds its own lean ·
     STOP when inter-member disagreement plateaus (don't manufacture consensus).

[4] RED-TEAM / PRE-MORTEM PASS  (separate agent, grounded)                 ── C4, C8
     "it's 12 months later, this failed badly — why?" + strongest case against the
     leading option + Key Assumptions Check + ACH-style disconfirmation.
     MUST substantiate each risk via wiki/web. Dissent preserved verbatim.

[5] CHAIN-OF-VERIFICATION  (separate grounded call)                        ── C2, lever 5
     extract load-bearing factual/quantitative claims → verify in a fresh call
     grounded on wiki+web → tag verified|unverified. Home of quantification.

[6] BOARD VERDICT SYNTHESIS  (MoA trace-level; quote-first; 3×+reconcile)  ── C3, C7, C8
     DQ-structured object (§5). Rumelt diagnosis→policy→action line ·
     options×criteria SAW table + weight-sensitivity · calibrated panel probability
     (WEP verbal band) · scenarios robust-across-futures · premortem failure-modes +
     early-warning signposts · explicit Dissent section · weakest_link · commitment.

[7] LOOP-CLOSE  (at decision time and at outcome resolution)              ── C7
     store verdict(prob, date, doorType) · on resolution log Brier/log per-member +
     panel → calibration ledger (JSONL, mirror token-usage) · grade decision-quality
     SEPARATELY from outcome (anti-resulting) · feed lessons to the wiki (pastLessons).
```

---

## 5. Concrete schema proposals (zod + storage types)

**Extend the member structured response** (`src/core/parsing/llm-response-schemas.ts` +
`src/storage/types.ts`). New fields (all serve C2/C3/C8/lever-5):

```ts
recommendation: string            // which alternative / explicit stance
probability: number               // 0–100, base-rate-anchored, granular (discourage 50)
referenceClass: string            // the outside-view base rate invoked
range?: { metric: string; low: number; high: number; p: number }  // e.g. 80% interval
keyAssumptions: string[]
whatWouldChangeMyMind: string[]
metaPrediction: string            // what the OTHER members will recommend (surprisingly-popular)
pTrue: number                     // 0–1 self-eval that own rec is correct
abstain: boolean                  // insufficient info → down-weight + bias HITL gate
```

**New Board Verdict object** (rendered top of show/export/GUI; the headline artifact):

```ts
interface BoardVerdict {
  frame: { decision: string; heldFixed: string[]; horizon?: string;
           domainValidity: 'kind' | 'wicked'; doorType: 'one-way' | 'two-way' };
  alternatives: { id: string; label: string }[];
  criteria: { name: string; weight: number }[];                 // Σ weight ≈ 1
  evaluation: { matrix: number[][]; weightedTotals: Record<string, number>;
                weightSensitivityNote: string };                // SAW, normalized 0–100 cells
  recommendation: { altId: string; rationale: string };         // Rumelt: diagnosis→policy→action
  confidence: { panelProbability: number; verbalBand: string;   // WEP band, e.g. "likely"
                method: 'consistency-weighted-surprisingly-popular';
                dispersion: number; survivedCrossExam: boolean };
  dissent: { memberName: string; position: string; grounds: string;
             survivedCrossExam: boolean }[];                     // preserved verbatim
  premortem: { failureModes: { mode: string; mitigation: string;
                               earlyWarningSignpost: string }[] };
  scenarios: { name: string; robustRecommendation: boolean }[];
  verifiedClaims: string[]; unverifiedClaims: string[];
  commitment: { owner?: string; triggers: string[] };
  weakestLink: { element: 'frame'|'alternatives'|'information'|'values'|'reasoning'|'commitment';
                 note: string };
  decisionQualitySelfRating: number;                            // 0–100, process not outcome
}
```

**Calibration ledger** (new, mirror `token-usage/YYYY-MM-DD.jsonl`): append one record per
resolved decision — `{ discussionId, verdictProbability, doorType, decidedAt, resolvedAt,
outcome: 'succeeded'|'partial'|'failed'|'learning', brier, logScore, perMember: {…} }`.

---

## 6. Prioritized roadmap (leverage × effort)

**Tier 0 — foundational, cheap, biggest accuracy win (do first):**
1. **Independent blind Round 1** — withhold peers in the round-1 prompt
   (`build-user-message.ts`); reveal anonymized aggregate from round 2+. (C1)
2. **Extend the member schema** with probability + referenceClass + metaPrediction +
   whatWouldChangeMyMind + pTrue + abstain. (C2/C3)
3. **Replace word-count consensus** with a semantic-clustering + Surprisingly-Popular
   aggregation pass in the orchestrator. (C3)

**Tier 1 — the Verdict (the headline feature):**
4. **Frame-first pass** (alternatives, criteria, kind/wicked, door-type). (C8)
5. **Board Verdict synthesis** — DQ-structured, MoA quote-first, weakest-link, SAW table,
   calibrated panel probability, dissent section. (C3/C7/C8)

**Tier 2 — adversarial rigor:**
6. **Cross-agent grounded red-team + pre-mortem pass.** (C4)
7. **Chain-of-Verification** for quantitative/factual claims. (C2, lever 5)
8. **VoI-gated clarifying questions** (reframe the existing pre-round gate). (C8)

**Tier 3 — close the loop (the moat):**
9. **Calibration ledger** (Brier/log JSONL) + **decision≠outcome** outcome tracking +
   **decisions dashboard** + feed lessons to wiki. (C7)

**Tier 4 — depth dials (stakes-gated):**
10. Self-consistency resampling (`--calibrated`), heterogeneous models per persona,
    cross-examination round, ETE convergence-stopping. (C2/C6)

This refines the earlier product roadmap (memory: `decision-intelligence-potency`): the prior
"Board Verdict + real confidence" intuition is correct, and the research adds the **independent
Round 1**, **Surprisingly-Popular aggregation**, **MoA trace-level synthesis**, **VoI gate**,
**kind/wicked gate**, and **Brier ledger** as the specific, evidence-backed mechanisms.

---

## 7. Open tensions for you to decide

1. **Cost vs rigor.** Self-consistency resampling, 3×-verdict, and verification passes multiply
   token cost. Memory says *quality > cost*, but recommend a **stakes-gated dial** (a "high-stakes"
   flag / door-type) so routine questions stay cheap and irreversible ones get the full pipeline.
2. **"Members building on each other" is part of the product's charm** — but C1 says round 1 must
   be blind. Resolution: keep it blind in round 1, then make rounds 2+ genuinely interactive
   (Delphi). Confirm the UX still *feels* like a board.
3. **Engineered diversity is limited by one backend** (all Claude via CLI). We can vary model
   alias (opus/sonnet/haiku) + temperature + persona, but true architectural heterogeneity
   (the strongest anti-consensus lever) is constrained. Decide how far to push.
4. **How much formal MCDA to expose to non-technical executives** — a SAW options×criteria table
   may be too much. Recommend progressive disclosure (headline recommendation + confidence first;
   the matrix behind a toggle).

---

## 8. Source index (per-angle files)

| # | Angle | File |
|---|-------|------|
| 1 | Naturalistic decision-making & expert intuition | `raw-findings/human/01-naturalistic-expertise.md` |
| 2 | Behavioral biases & debiasing | `raw-findings/human/02-behavioral-biases-debiasing.md` |
| 3 | Forecasting & calibration | `raw-findings/human/03-forecasting-calibration.md` |
| 4 | Formal decision analysis (DQ/Howard/MCDA/VoI) | `raw-findings/human/04-decision-analysis-formal.md` |
| 5 | Elite practitioner frameworks | `raw-findings/human/05-elite-practitioner-frameworks.md` |
| 6 | Intelligence tradecraft & SATs (ACH/red-team) | `raw-findings/human/06-intelligence-sat-redteam.md` |
| 7 | Strategy, systems, scenarios, pre-mortem | `raw-findings/human/07-strategy-systems-scenario.md` |
| 8 | Group deliberation & aggregation | `raw-findings/human/08-group-deliberation.md` |
| 9 | LLM reasoning techniques | `raw-findings/llm/09-llm-reasoning-techniques.md` |
| 10 | Multi-agent debate & LLM-as-judge | `raw-findings/llm/10-multiagent-debate.md` |
| 11 | LLM calibration & uncertainty | `raw-findings/llm/11-llm-calibration-uncertainty.md` |
| 12 | LLMs as forecasters/judges | `raw-findings/llm/12-llm-forecasting-judgment.md` |
| 13 | Prompting craft for analysis | `raw-findings/llm/13-prompting-for-analysis.md` |
| 14 | Community & practitioner signal | `raw-findings/community/14-community-signal-sweep.md` |

arXiv query digests (46): `raw-findings/arxiv/results/*.{md,json}` · client + docs:
`raw-findings/arxiv/{arxiv_query.py,README.md}`.
