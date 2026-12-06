# R2 — Calibration & Verbalized Confidence in the Reasoning-Model Era (re-test of C2)

**Date:** 2026-06-22 · **Agent:** R2 · **Scope:** Does test-time compute / extended thinking improve or worsen verbalized confidence & calibration (ECE)? Are o1-style / Opus-4.x reasoning models better calibrated? Does self-consistency / semantic-entropy still help, or is one strong pass enough? Can we trust confidence from the thinking trace?

**C2 (earlier conclusion, pre-reasoning, from 2306.13063 / 2305.14975 / 2207.05221):** "Verbalized self-reported confidence is unreliable & RLHF-overconfident; derive confidence from consistency / dispersion instead."

---

## Verdict: **CONFIRM, with one REFINE**

The reasoning era **does not rescue** raw verbalized confidence — it largely makes it *worse*, and the mechanism is now identified, not just observed. So the core of C2 stands and is **strengthened**: do not trust a single member's self-reported probability; derive confidence from consistency/dispersion across resamples.

**REFINE (the genuinely new part):** for *reasoning* models, the best signal is no longer "consistency *vs* verbalized" but a **cheap hybrid** of (a) cross-sample semantic consistency and (b) signals *read out of the thinking trace itself* (hedging markers, self-checking, trajectory geometry). Two samples + hybrid now beats large-budget self-consistency, and single-pass trace-based gates recover most of the resampling signal at ~10x lower cost. This is a meaningful upgrade to "just resample N times."

---

## New evidence (reasoning-specific; IDs, dates, numbers)

### A. Extended thinking *worsens* verbalized confidence — and we now know why
- **2603.25052 "Closing the Confidence-Faithfulness Gap"** (2026-03-26) + **2604.22215** (2026-04-24): the **"Reasoning Contamination Effect."** Calibration and verbalized-confidence directions are encoded *linearly but orthogonally*; when a model is asked to *reason through* a problem **and** verbalize confidence, the reasoning process disrupts the verbalized-confidence direction, **exacerbating miscalibration**. 2604.22215 finds reasoning-trace length has a strong *negative* partial correlation with confidence quality (rho = -0.36). → Longer thinking ≠ better-stated confidence.
- **2604.05757** (2026-04-07): "LLMs remain overconfident **when reasoning is involved**," and several overconfidence-inducing n-grams coincide with the cue phrases deliberately injected for test-time scaling ("let me verify," "wait"). Test-time-scaling scaffolding itself inflates stated confidence.
- **2602.00085 CARE-RFT** (2026-01-22) & **2604.23333 RLCM** (2026-04-25) & **2604.09529 / 2603.29492**: outcome-based RLVR/RFT — the exact training that *creates* reasoning models — **amplifies hallucination and worsens calibration**; unconstrained RFT "severely compromises trustworthiness." This is the reasoning-era restatement of the RLHF-overconfidence finding behind C2, now with the RL math.
- **2604.01457 "Wired for Overconfidence"** (2026-04-01): circuit-level — a compact set of middle-to-late MLP/attention blocks writes a confidence-*inflation* signal at the final token; the inflation is structural, not incidental.

### B. Raw verbalized confidence still fails the practical tests
- **2606.03969 "Quantifying Faithful Confidence Expression in LRMs"** (Yale, 2026-06-02): the headline reasoning-era paper. "**Reasoning behaviors do not automatically translate to improved faithful calibration**"; prompt tricks that help non-reasoning models *don't transfer*; different confidence estimators disagree on the same trace. Establishes faithful calibration as a *distinct, unsolved* target for LRMs.
- **2605.24299 "LLMs Show No Signs of Individuated Metacognition"** (20 frontier LLMs): confidence–performance link collapses once items all models agree on are removed. Math-reasoning looks like an exception **only because reasoning models answer the confidence question by re-solving in the CoT** — a confound, not real metacognition.
- **2606.03535** (rerankers) & **2605.27752**: direct verbalized confidence "severely overconfident"; self-consistency is "competitive with SOTA and better calibrated in almost all settings." Protocol-sensitivity paper shows the verbalized-vs-token ECE gap can even flip sign with elicitation choices.
- **Vendor / o1-o3 (mixed, the one pro-reasoning data point):** OpenAI's o1 system card reported o1 *well-calibrated* on MMLU; web evidence shows thinking models report *lower* confidence at *higher* accuracy (o3 ~56.7% stated vs GPT-4.1 96.8%, Gemini-2.5-Flash 93.2%) — i.e., RL-tuned frontier reasoners may be *less wildly overconfident* than chat models, but still not reliably faithful at the item level (consistent with 2606.03969).

### C. The REFINE: hybrid consistency + trace signals beat both, cheaply
- **2603.19118 "How Uncertainty Estimation Scales with Sampling in Reasoning Models"** (3 reasoning models, 17 tasks): both self-consistency and verbalized confidence *do* scale, but **most of the gain comes from combining them** — a hybrid at just **2 samples improves AUROC up to +12** and beats either signal alone even at large budgets. Gains are domain-dependent (strongest in math, the RLVR home turf).
- **2604.06389 SELFDOUBT** (single-pass, 7 models, BBH/GPQA-D/MMLU-Pro): extracts a **Hedge-to-Verify Ratio from the thinking trace**. Traces with **no hedging markers are correct 96%** of the time (free high-precision gate); the full score "significantly outperforms sampling-based semantic entropy at **10x lower cost**." Cascade = 90% accuracy @ 71% coverage, no labels.
- **2605.06308 "Measuring Black-Box Confidence via Reasoning Trajectories"** (incl. **Claude Sonnet 4.6 + Gemini 3.1 Pro**): fusing trajectory-geometry + coverage + verbalized at **K=4** Pareto-beats self-consistency at K=8 in 6/6 settings (median AUC 0.78 vs 0.71). Verbalized channel contributes residual signal in only 6/18 settings — i.e., verbalized alone is weak, but adds a little on top of geometry/consistency.
- **2605.09502** (diagnostic-not-causal): a linear probe predicts trace correctness at **0.95 AUROC from the first step**, while verbalized confidence on wrong traces is 4.55/5 ≈ correct traces 4.87/5. The information *is there internally* but the *verbal readout hides it*.
- **2604.19444** (single-generation calibration): distills an offline self-consistency proxy into a 1-pass predictor across 9 reasoning models — lets you get consistency-like calibration without paying for N samples every time.

### D. Directly multi-agent / board-relevant
- **2607-era 2605.22949 MARGIN** (multi-agent coordination): "raw verbalized confidence **fails to beat random** at pairwise resolution (43–50%) on hard benchmarks"; online per-agent runtime recalibration lifts it to 70–89%. Design-time temperature/Platt scaling degrades under shift.
- **2601.19921 "Demystifying Multi-Agent Debate"** (6 reasoning-QA benchmarks): vanilla debate underperforms majority vote; the two missing ingredients are **diversity of initial viewpoints** and **explicit calibrated confidence communication** — both improve debate. Direct mandate for how AAB should run a board.
- **2605.04236 DASE**: ensemble adaptive-stopping commit-signal is *complementary to* single-call verbalized confidence (they disagree on 37% of routing) and matches "Opus 4.6 Standard verbalized confidence" at matched coverage — verbalized is a real but partial channel.

---

## What changed vs the pre-reasoning conclusion

1. **Mechanism, not just observation.** Pre-reasoning work *observed* overconfidence. The 2026 corpus *localizes* it: orthogonal confidence/calibration directions (2603.25052), inflation circuits (2604.01457), and the Reasoning Contamination Effect — asking a model to think *and* state confidence actively corrupts the stated number.
2. **Test-time compute does not fix calibration; it can worsen the verbal readout.** Longer traces → worse confidence faithfulness (2604.22215), and RLVR/RFT (the recipe that makes reasoning models) trades calibration for accuracy (CARE-RFT, RLCM).
3. **The internal signal got *richer* even as the verbal one stayed bad.** Probes hit 0.95 AUROC; trace-derived hedging markers and trajectory geometry are now usable black-box signals that pre-reasoning work didn't have (the trace didn't exist as a surface then).
4. **Frontier RL-tuned reasoners may be *somewhat* less catastrophically overconfident** (o1/o3 lower-confidence-higher-accuracy pattern) — a partial counterweight, but item-level faithfulness is still unsolved (2606.03969). Not enough to overturn C2.
5. **The efficiency frontier moved.** "Resample 10x for self-consistency" is now dominated by 2-sample hybrids and single-pass trace gates — important because AAB pays real money/latency per Claude call.

---

## Updated AAB wiring

**Can we trust an Opus-4.x member's verbalized probability more now? — No, not on its own.** Treat a member's self-stated confidence number as a weak, optionally-additive channel, never as the routing/weighting signal. The Reasoning Contamination Effect means our current prompt (which asks members to reason *and* emit confidence in one shot) is close to the worst case for verbalized faithfulness.

Concrete changes for the orchestrator / conversation-flow engine:

1. **Keep deriving board-level confidence from dispersion — strengthened.** Confidence on a recommendation should come from cross-member / cross-resample *semantic agreement*, not the average of members' stated probabilities (2606.03535, 2605.27752, MARGIN). C2's core directive holds.
2. **Adopt the cheap hybrid instead of brute resampling.** Where AAB wants a confidence score, combine (a) light consistency (even **N=2** resamples of a member, or agreement across the existing panel) with (b) a stated-confidence channel — hybrid at 2 samples beats large-budget self-consistency (2603.19118, 2605.06308). This fits the "quality over cost" standing priority while not blowing the token budget.
3. **Mine the thinking trace for a free uncertainty gate.** If Claude extended-thinking traces are accessible, compute a SELFDOUBT-style **Hedge-to-Verify Ratio**: a member trace with *no* hedging markers is a high-precision "trust" gate (~96% correct); traces dense in "wait / but / not sure" without offsetting self-checks should be down-weighted and are good triggers for the existing clarification gate / follow-up round. This is ~free (already-generated text) and model-agnostic for our shell-out architecture (no logits needed). (2604.06389, 2603.19118)
4. **Inject diversity + calibrated confidence into the board protocol.** Multi-agent debate only beats majority vote when members start from *diverse* viewpoints and exchange *calibrated* confidence (2601.19921). AAB should (i) preserve persona diversity rather than letting members converge, and (ii) have the orchestrator *recalibrate* each member's stated confidence online from observed track record rather than taking it at face value (MARGIN-style runtime grading) — especially since per-member confidence "fails to beat random" raw.
5. **Penalize over-thinking that masquerades as confidence.** Longer member responses are *not* evidence of higher reliability (2604.22215, 2605.25856 — users overestimate competence from verbose traces but performance doesn't improve). Don't let the orchestrator weight verbose members higher.
6. **Do NOT spend on design-time temperature/Platt calibration of confidence** — it degrades under the distribution shift of arbitrary business questions (MARGIN). Prefer online, per-member, per-confidence-band normalization from the discussion stream.

Net: C2's "don't trust verbalized confidence; use consistency/dispersion" is the right backbone. The 2026 upgrade is **hybrid (cheap-consistency + trace-derived hedging) + online per-member recalibration + enforced diversity**, rather than raw resampling alone.

---

## Sources

arXiv (this sweep, 2026):
- 2606.03969 — Quantifying Faithful Confidence Expression in LRMs (Yale)
- 2603.25052 — Closing the Confidence-Faithfulness Gap (Reasoning Contamination Effect)
- 2604.22215 — Verbal Confidence Saturation in 3–9B Instruct LLMs (reasoning-trace length ↔ confidence rho=-0.36)
- 2603.19118 — How Uncertainty Estimation Scales with Sampling in Reasoning Models (hybrid, +12 AUROC @ 2 samples)
- 2604.06389 — SELFDOUBT: Hedge-to-Verify Ratio, single-pass trace UQ
- 2605.06308 — Measuring Black-Box Confidence via Reasoning Trajectories (Claude Sonnet 4.6, Gemini 3.1 Pro)
- 2605.09502 — Hidden Error Awareness in CoT: signal is diagnostic, not causal (0.95 AUROC probe)
- 2605.24299 — LLMs Show No Signs of Individuated Metacognition (math = confound)
- 2606.03535 — Can LLM Rerankers Predict Their Own Ranking Performance (verbalized severely overconfident)
- 2605.27752 — Asking Is Not Enough: Protocol Sensitivity in Confidence Calibration
- 2604.05757 — Influential N-grams in Confidence Calibration (test-time cue phrases inflate confidence)
- 2602.00085 — CARE-RFT; 2604.23333 — RLCM (RFT/RLVR worsen calibration)
- 2604.01457 — Wired for Overconfidence (inflation circuits)
- 2604.19444 — Unsupervised single-generation calibration (distilled self-consistency)
- 2605.22949 — MARGIN: runtime confidence calibration for multi-agent coordination
- 2601.19921 — Demystifying Multi-Agent Debate (diversity + calibrated confidence)
- 2605.04236 — DASE: adaptive-stopping commit signal vs verbalized confidence
- 2605.25856 — verbose traces inflate perceived competence without performance gain

Web:
- [OpenAI o1 — Wikipedia](https://en.wikipedia.org/wiki/OpenAI_o1)
- [Confidence Should Be Calibrated More Than One Turn Deep (arXiv 2604.05397)](https://arxiv.org/pdf/2604.05397)
- [Beyond Binary Rewards: Training LMs to Reason About Their Uncertainty (arXiv 2507.16806)](https://arxiv.org/pdf/2507.16806)
