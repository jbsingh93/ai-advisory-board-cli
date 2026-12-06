# R5 — Test-Time Compute (Extended Thinking) and Decision/Judgment Quality

Research sweep R5. Re-testing C5 + anti-overclaim conclusion under frontier
test-time-compute (TTC) models (Claude Opus 4.x extended thinking, o1/o3, DeepSeek-R1).

**Original (pre-reasoning) conclusion C5:** "Free-form CoT only helps math/symbolic
not prose judgment; LLM ensembles ≈ crowd but LAG elite experts; don't overclaim
expert-level." Anchored on 2409.12183 ("To CoT or not to CoT") + forecasting papers.

---

## Verdict: **REFINE** (core anti-overclaim CONFIRMED; "only math" REFUTED at the margin)

The reasoning era moves the needle but **does not overturn the cautious conclusion**.
Three sub-verdicts:

1. **CONFIRM** — the anti-overclaim. Frontier reasoning models still **beat the
   generic crowd but lag elite superforecasters/experts** on real-world judgment
   under uncertainty. The gap narrowed; it did not close. Do not claim expert-level.
2. **REFUTE (partial)** — "CoT *only* helps math/symbolic." Test-time compute now
   produces **real, measurable gains on some judgment-adjacent tasks** (forecasting
   calibration, strategic/economic multi-step reasoning, verifiable analytic
   sub-steps). The "only math" framing is too strong for 2025-2026.
3. **CONFIRM + sharpen** — the *limits*. Extended thinking has a well-documented
   **failure surface on knowledge-bound, commonsense, theory-of-mind, and
   subjective tasks**, where more thinking is flat or **net-negative** (overthinking,
   harmful overthinking, perspective drift, complexity collapse). AAB's domain
   (business judgment under uncertainty) straddles both regimes — so the right move
   is a **stakes-gated thinking dial**, not "always think harder."

Net for AAB: extended thinking is **worth spending on the analytic/decompose-able
core of a business question** (structuring tradeoffs, computing implications,
stress-testing a plan), and **worth withholding on the subjective/values/taste
layer** where it adds tokens and drift without accuracy. Budget it; don't max it.

---

## New evidence

### A. Inference-time scaling laws (the mechanism is real)

- **Snell et al., 2408.03314, "Scaling LLM Test-Time Compute Optimally can be More
  Effective than Scaling Model Parameters" (Aug 2024).** Compute-optimal,
  difficulty-adaptive allocation of test-time compute is **>4× more efficient than
  best-of-N**; on problems where a small base model is non-trivially capable, TTC
  lets it **outperform a 14× larger model** under FLOPs-matched eval. Caveat baked
  into the title's own data: the win is on problems where the base model already has
  "non-trivial success rates" — i.e. **scaling amplifies latent capability, it does
  not manufacture it.** This is the load-bearing caveat for AAB.
- **DeepSeek-R1 (2501.12948)** and **s1 / budget-forcing (2501.19393)** established
  that long-CoT RL + a simple "wait"-token budget-forcing lever produce monotone TTC
  curves **on verifiable domains** (math/code). s1's whole premise — force more
  thinking by appending "Wait" — only works where a verifier-shaped reward exists.
- **GIM benchmark (2605.18663, Meta FAIR, "Grounded Integration Measure," 820
  problems, IRT over >200k responses, 28 models).** Most extensive published study
  of TTC-vs-capability trade-off on a *grounded, non-math-gated* benchmark. Headline:
  **"within-family configuration choices, such as thinking budget and quantization,
  matter as much as model selection."** Thinking budget is a first-class lever even
  off the math axis — but it's a *dial with a sweet spot*, not a monotone "more=better."
- **Asymptotic CoT theory (2606.03217, stat.ML).** Exact generalization-error formula
  for CoT depth shows a **sharp phase transition: exponential → polynomial →
  saturation → overthinking.** Deeper reasoning helps **only with sufficiently rich
  pretraining/context**; with thin context, longer reasoning causes **error
  amplification.** Theoretical backing for "thinking helps the analyzable core, hurts
  the under-specified."

### B. Judgment / forecasting / strategy results (the new, AAB-relevant layer)

- **Forecasting vs humans (Lu, 2507.04562; ForecastBench 2409.19839; forecasting
  research substack).** SOTA LLMs (GPT-4.x, o3/o4-mini, Claude-3.5, R1) now reach
  **Brier ≈ 0.135–0.159 in real-world event tournaments, beating the generic human
  crowd (≈0.149)** — but **elite superforecasters sit at Brier ≈ 0.02–0.08.** Best
  reported model (GPT-4.5) ≈ **0.101 vs superforecasters 0.081**; projected
  model-SF parity *late 2026, not yet.* **o1's forecasting edge is small-to-none** on
  ForecastBench despite huge Metaculus-style reasoning scores — reasoning prowess on
  math does **not** transfer 1:1 to calibrated forecasting. **This is the single
  cleanest CONFIRM of the anti-overclaim.**
- **CEO-Bench (2606.17459), "Can LLMs Be CEOs?"** Directly AAB-shaped: 5 frontier
  models, CEO-level strategic capital reallocation, **four role-conditioned C-suite
  advisors (CFO/CTO/COO/CMO) giving conflicting advice** under info asymmetry. All
  models hit high *structural validity* but **diverge sharply on strategic
  calibration — the hardest layer.** Named failure modes: **single-advisor capture,
  conservative default under ambiguity, historical amnesia**, and a structural
  **integration–boldness tradeoff** (models that engage more deeply with conflicting
  views become *less decisive*). This is almost a spec sheet for AAB's risks.
- **Multi-Agent Fictitious Play (2606.19308).** Decision tasks with "stance
  entanglement" (mutually dependent stakeholder decisions) are **distinct from
  execution complexity** and are *not* solved by naive divide-and-conquer MAS;
  equilibrium-seeking (best-response) multi-agent loops beat single/multi-round
  baselines on tournament strength + robustness. Suggests AAB's value is in the
  *structured disagreement*, not in any one member thinking longer.
- **EDGAR-Forecast (2606.18192).** Filing-grounded *numerical* forecasting after
  knowledge cutoff — a verifiable economic-reasoning slice where TTC should help.
- **ForecastBench-Sim (2606.18686, ICML 2026 spotlight).** Simulated-world
  (Freeciv) forecasting with arbitrary horizons + counterfactual/causal intervention
  worlds — built precisely because real forecasting resolves too slowly to measure
  reasoning gains cleanly.
- **SLMJury (2606.07810).** Judge-quality study, 16 models: **"overthinking effect is
  domain-dependent — quick 10-token verdicts match or beat extended reasoning on
  *math* judging, while reasoning wins on *general* tasks by up to 23%."** Also:
  **multi-agent debate (Reflect-Critique-Refine) *degraded* accuracy across all
  configs.** Two direct AAB signals: (a) extended thinking *does* help general/prose
  judgment (REFUTE "only math"), (b) naive debate can hurt (caution on round-stacking).
- **TxBench-PP (2606.19245).** Real preclinical-pharmacology *decisions*: best config
  **Claude Opus 4.8 = 59.3%**, GPT-5.5 = 55.3% — i.e. frontier reasoning models
  **still fail ~40% of expert program decisions.** Anti-overclaim, hard numbers.

### C. The LIMITS (where thinking does NOT help — sharpened)

- **Apple, "The Illusion of Thinking" (machinelearning.apple.com, May 2025).**
  Reasoning effort rises with complexity then **declines past a threshold; accuracy
  collapses to ~0** on hard controlled puzzles (Tower of Hanoi, etc.).
  **Rebuttals matter:** "The Illusion of the Illusion of Thinking" (2507.01231) +
  Anthropic — much of the collapse is an **eval artifact** (output-length/format
  limits, some problems unsolvable-by-design scored as failures). **But the refined
  replication still finds a *partial genuine* cognition limit** at moderate
  complexity. Honest read for AAB: **don't treat "thought tokens" as a guarantee of
  rigor on genuinely hard combinatorial problems.**
- **Harmful overthinking (2606.02835).** Distinguishes *verbose* (redundant, harmless)
  from *harmful* overthinking (continued reasoning **destabilizes an already-correct
  answer**). Stopping at first-correct prefix improves accuracy **up to 21%**. Early
  stopping fixes verbose but **NOT harmful** overthinking; drivers are "logical drift"
  + reinterpretation. Generalizes from multimodal to language-only.
- **Subjective / commonsense / ToM tasks (2602.10625 ToM; 2603.14761 commonsense;
  web synthesis).** Extended thinking gives **only modest gains on commonsense
  brainteasers and *degrades* some categories** ("overthinking paradox"). On Theory-
  of-Mind, "extended reasoning **amplifies noise and induces perspective drift, often
  overwriting correct initial intuitions**." Contrast: math gains rise with hardness
  (negligible → +15pts GSM8k). **Mechanism: no checkable intermediate state ⇒ thinking
  adds variance, not signal.**
- **CoT can amplify bias (MIRAGE, 2606.16562).** **CoT *amplifies* (not suppresses)
  harmful associations by 12–34%** vs direct completion; agentic decisions show
  9–22pp asymmetry on identical evidence. More thinking ≠ more fair/better judgment.
- **Medical overthinking is decodable but not steerable (2605.05715); quantized
  models overthink (2606.00206); KCSAT-ML (2606.10403):** within one model family
  TTC **flips between anti-scaling on the hardest items and overthinking on the easy
  ones** — "two faces of the same alignment failure." Accuracy-vs-budget is
  **non-monotonic.**
- **Consequence-aware allocation (2606.04402, "Not All Errors Are Equal").** Current
  thinking models **do not allocate compute according to *consequence*** — only
  predicted difficulty. A consequence-aware scheduler cuts cost-weighted loss
  **22–33%** under matched budget. Direct blueprint for AAB's stakes-gated dial.

---

## Where thinking helps vs doesn't — mapped to AAB (business judgment under uncertainty)

A business question is **not one task**; it decomposes into layers with opposite TTC
responses:

| Layer of a business question | TTC / extended thinking helps? | Evidence |
|---|---|---|
| Decompose problem, enumerate options, surface constraints | **Yes** | Snell 2408.03314; GIM 2605.18663 |
| Quantitative implications, unit economics, scenario math, NPV | **Yes (strongest)** | Snell; verifiable-domain TTC; EDGAR-Forecast |
| Multi-step strategic/economic reasoning, conditional plans | **Yes (moderate)** | CEO-Bench 2606.17459; SLMJury (+23% general) |
| Probability/forecast calibration | **Partial** — beats crowd, lags experts; reasoning ≠ calibration | 2507.04562; ForecastBench |
| Synthesizing conflicting advisor stances into a decision | **Mixed** — deeper engagement → *less* decisive (integration–boldness tradeoff); naive debate can hurt | CEO-Bench; SLMJury (debate↓); 2606.19308 |
| Values / taste / "what kind of company do we want to be" | **No** — subjective, no checkable state | ToM 2602.10625; commonsense 2603.14761 |
| Recall of a specific fact the model doesn't know | **No** — knowledge-precision problem, looping ≠ knowing | doom-loops 2606.13705; KCSAT-ML |
| Fairness / bias-sensitive judgment | **No / negative** — CoT amplifies bias | MIRAGE 2606.16562 |

**Bottom line for AAB:** the gains live in the *analyzable core* (structure + math +
conditional reasoning); the costs (drift, overthinking, false confidence, bias
amplification) live in the *subjective/values/recall layer*. AAB questions almost
always contain both, so a fixed "always think hard" policy is wrong in both
directions.

---

## What changed vs pre-reasoning (2409.12183 baseline)

- **Then:** free-form CoT gave ~no lift outside math/symbolic; the gain was "mostly
  the final equation-solving step." **Now:** RL-trained long-CoT + verifier-shaped TTC
  gives **real lift on general/strategic/analytic judgment** (SLMJury +23% general;
  CEO-Bench separates models on strategy; Snell's amplify-latent-capability result).
  ⇒ "only math" is **REFUTED at the margin.**
- **Then & still now:** LLM ensembles ≈ crowd, **lag elite forecasters/experts**.
  Reasoning models narrowed the crowd gap but the **expert gap persists** (Brier ~0.10
  vs SF ~0.08; o1 ≈ public-median on ForecastBench). ⇒ anti-overclaim **CONFIRMED.**
- **New axis that didn't exist pre-reasoning:** a *cost/quality dial* (thinking budget)
  with a **documented sweet spot and a downside** (overthinking, harmful overthinking,
  complexity collapse, bias amplification). Pre-reasoning research had no concept of
  "too much thinking degrades the answer." This is the biggest genuinely new finding.

---

## Updated AAB wiring

AAB already runs Opus 4.x extended thinking. Recommendations:

1. **Stakes-gated thinking dial (do this).** Don't max thinking on every member call.
   Gate budget on **consequence × analyzability**, not difficulty alone
   (2606.04402 shows consequence ⟂ difficulty and a consequence-aware scheduler cuts
   cost-weighted loss 22–33%). Concretely: a low-stakes "should we rename the Slack
   channel" question gets a low/zero thinking budget; a "$50k pivot" gets a high
   budget **on the analytic sub-questions** (unit economics, runway, downside) but
   not on the "what's our vibe" framing.
2. **Spend thinking on the orchestrator's *structuring* and on members' *analytic*
   reasoning; cap it on subjective synthesis.** The orchestrator is already a fast
   one-shot — keep it cheap. The judgment value is in members decomposing + computing,
   not in longer prose.
3. **Watch the integration–boldness tradeoff (CEO-Bench).** AAB's whole design —
   convene conflicting advisors — risks the documented failure where deeper
   engagement with disagreement yields *less decisive* output. Consider an explicit
   "force a recommendation + confidence" step so the panel doesn't dissolve into
   balanced-both-sides mush.
4. **Be wary of stacking debate rounds.** SLMJury: naive Reflect-Critique-Refine debate
   *degraded* accuracy across all configs; 2606.16710: misinformation persists across
   debate. More rounds is not free quality. AAB's follow-up/continue flow should add
   rounds for *new information*, not for re-deliberation of the same evidence.
5. **Add a "no checkable state ⇒ short thinking" heuristic** for values/taste/ToM-
   flavored questions; longer thinking there amplifies drift (2602.10625, MIRAGE).

### What NOT to overclaim (for the wiki badge / coach surface)
- ❌ "Extended thinking makes the board reason at expert/superforecaster level."
  → It's **above generic-crowd, below elite-expert** (Brier ~0.10 vs ~0.08; TxBench
  ~40% decision-failure even for Opus 4.8).
- ❌ "More thinking = more rigor / more fairness." → Overthinking can **flip a correct
  answer** (2606.02835) and CoT can **amplify bias 12–34%** (MIRAGE).
- ❌ "Thinking budget is monotone — turn it to max." → Non-monotonic, with a sweet spot
  (KCSAT-ML, asymptotic theory 2606.03217, GIM).
- ✅ Safe claim: "The board uses extended reasoning to *structure the problem and work
  through the analytics*; on subjective and forecasting calls it's a *strong
  thinking partner, not an oracle* — treat probabilities as crowd-grade, not
  superforecaster-grade."

---

## Sources

arXiv (R5 sweep, results/R5-*.{md,json}):
- 2408.03314 — Snell et al., Scaling LLM Test-Time Compute Optimally (foundational)
- 2501.12948 — DeepSeek-R1; 2501.19393 — s1 / budget-forcing (foundational)
- 2606.18663? GIM = 2605.18663 — Grounded Integration Measure (Meta FAIR), thinking-budget study
- 2606.03217 — Asymptotic Theory of CoT (phase transition / overthinking)
- 2606.17459 — CEO-Bench (LLMs as CEOs, conflicting C-suite advisors)
- 2606.19308 — Multi-Agent Fictitious Play (decision/stance entanglement)
- 2606.18686 — ForecastBench-Sim; 2606.18192 — EDGAR-Forecast
- 2606.07810 — SLMJury (overthinking domain-dependent; debate degrades)
- 2606.19245 — TxBench-PP (Opus 4.8 = 59.3% on expert decisions)
- 2606.02835 — Thinking Past the Answer (harmful overthinking, +21%)
- 2606.16562 — MIRAGE (CoT amplifies bias 12–34%)
- 2606.10403 — KCSAT-ML (non-monotonic TTC; anti-scaling vs overthinking)
- 2606.04402 — Not All Errors Are Equal (consequence-aware compute, 22–33%)
- 2602.10625 — Reasoning models on Theory-of-Mind; 2603.14761 — BrainBench commonsense
- 2606.13705 — doom-loops / knowledge-precision; 2606.00206 — quantized overthinking

Web:
- arxiv.org/abs/2408.03314 — Snell, compute-optimal TTC
- arxiv.org/pdf/2507.04562 — Lu, LLMs vs expert forecasters
- arxiv.org/pdf/2409.19839 — ForecastBench
- forecastingresearch.substack.com — LLM forecasting vs crowd/superforecasters (Brier numbers)
- machinelearning.apple.com/research/illusion-of-thinking — Apple, Illusion of Thinking
- arxiv.org/abs/2507.01231 — "The Illusion of the Illusion of Thinking" (rebuttal)
- arxiv.org/abs/2506.04178 — OpenThoughts (reasoning-data progress on math/code/science)
