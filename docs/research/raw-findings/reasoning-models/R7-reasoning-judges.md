# R7 — Do reasoning models make better, less-biased JUDGES / AGGREGATORS? (re-test of C3)

Research agent R7, focused follow-up sweep. AAB now runs frontier reasoning models (Claude Opus 4.x extended thinking). The orchestrator that synthesizes the Board Verdict **is** a judge/aggregator, so this question is load-bearing for AAB design.

C3 (original, pre-reasoning): "LLM-as-judge has position/verbosity/self-preference biases; debate amplifies judge bias; aggregate over reasoning traces (MoA)." Cites 2505.19477, 2406.04692, 2605.29116, MT-Bench.

---

## Verdict: **REFINE** (C3 mostly holds; two parts upgraded, one nuanced)

- **Biases persist into reasoning models — REFINE, lean CONFIRM.** Extended thinking does **not** reliably remove position/self-preference/verbosity bias. It *adds* a new failure mode ("superficial reflection bias"). So the orchestrator still needs structural debias scaffolding even on Opus 4.x. C3's bias warning survives the reasoning era.
- **"Aggregate over reasoning traces (MoA)" — CONFIRM, strengthened.** 2605.29116 (one of C3's own cites) is now corroborated and extended: trace-level synthesis beats voting *and beats heterogeneous model pools*, and a reasoning aggregator reading full traces is the right unit. This is the strongest, most actionable result for AAB.
- **One genuine update vs C3:** *training* a judge to reason (RM-R1, J1, JudgeLRM, DeepSeek-GRM) measurably beats scalar/non-reasoning judges, AND structured/decomposed evaluation + self-reflection is the most reliable debias lever now — more so than position-swapping alone. C3 didn't have this.

Net: keep the "judges are biased, synthesize over traces" core; *refine* the prescription from "swap positions to debias" toward "reasoning judge + structured rubric + still-randomize-position."

---

## New evidence (reasoning-judge bias / quality — IDs, dates, numbers)

### Reasoning does NOT auto-fix judge bias (and adds a new one)
- **Assessing Judging Bias in Large Reasoning Models** (2504.09946, Apr 2025, Wang et al., UC Berkeley/NUS): LRMs (o1/R1-class) remain biased as judges. **Notable position bias — they prefer options in LATER positions** (note: opposite direction to the classic first-position bias in non-reasoning judges, so position-swap mitigation is still required, just recalibrated). Novel **"superficial reflection bias"**: inserting phrases that *mimic* reasoning ("wait, let me think…") significantly sways an LRM judge — appearance of reasoning ≠ reasoning. LRMs are *more* robust than plain LLMs only on fact-related datasets. Mitigation: targeted prompts cut bias up to **19% (preference)** / **14% (fact)**; **self-reflection prompting is particularly effective for LRMs.**
- **Reliability without Validity** (2606.19544, Jun 2026, Norman et al.): largest LLM-as-judge audit to date — 21 judges, 9 providers, MT-Bench/JudgeBench/RewardBench, ~541k judgments, **including the April 2026 frontier**. Findings: kappa deflation universal (33-41pp gap between exact-match and chance-corrected agreement); **two production-deployed judges show high test-retest reliability (>0.95) coexisting with severe position bias (>0.10)** — a "consistency-bias paradox" (a confident judge is not an unbiased one); verbosity bias *small* (<0.011) under a single pairwise rubric. Frontier ≠ debiased.
- **Quantifying & Mitigating Self-Preference Bias** (2604.22891, v4 Jun 2026): across 20 LLMs, **advanced capability is uncorrelated or even negatively correlated with low self-preference bias** — i.e., a stronger/reasoning model is not automatically a fairer self-judge. A structured multi-dimensional (cognitive-load-decomposed) evaluation reduces SPB by **31.5% avg**. Web evidence (Curse-of-Knowledge 2509.03419) reports Qwen3-235B-Thinking shows the *strongest* self-preference among models studied → thinking can amplify SPB.
- **Judging the Judges: Bias Mitigation Strategies** (2604.23178, Apr 2026): style bias dominant (0.76-0.92), position bias tiny (≤0.04) in frontier judges, length handled correctly (0.92-1.00 truncation accuracy → quality-sensitive, not naive length bias). Debiasing is **model-dependent**: combined-budget strategy lifts Claude Sonnet 4 by **+11.2pp**.
- **Coin Flip Judge** (2606.13685): single-trial pairwise judging flips 13.6% of the time; ~11 trials needed for majority vote to recover a 50-trial reference verdict 95% of the time → single-shot orchestration is noisy regardless of model.

### Self-preference may be weaker than C3 feared, in the *right* setup
- **Self-Preference Is Weak or Absent under Genuine Authorship** (2606.20093, Jun 2026): with a deterministic verifier, authors reject verified-good fixes to their own drafts at the same rate as fresh judges (gap -5.1pp, n.s.). 97% of rejections are flaw-catching, not preference.
- **LLM Jury (medical)** (2604.14892, v3 Jun 2026): a 3-frontier-model jury shows **no self-preference / no same-vendor favoritism**; calibrated jury matches expert panels and has *lower* severe-error probability than human re-scorers.
- **LLM teams ChGK** (2605.30459): no self-preference in a captain aggregating teammate answers; **captain judgments improve when given peer rationales, not just answers** (direct trace-level-synthesis signal).
- Takeaway: self-preference is real but **context-dependent** — strongest in free-form same-model self-judging, attenuated by (a) cross-model juries, (b) verifiable criteria/rubrics, (c) reading rationales. AAB's orchestrator judging *other* board members' outputs is in the lower-risk regime; AAB should still avoid letting the synthesizer grade its own prior text.

### Training judges to reason beats scalar / bigger judges
- **RM-R1: Reward Modeling as Reasoning** (2505.02387, May 2025): a reward model that generates rubrics/critiques before judging beats scalar RMs and larger baselines (RewardBench, Skywork, math/code); reasoning > scale for reward quality.
- **J1** (2505.10320): RL recipe explicitly targeting position bias with consistency rewards.
- **JudgeLRM** (2504.00050), **DeepSeek-GRM**, **Think-J** (2505.14268): RL-trained reasoning judges/generative reward models — the consensus 2025 direction is *generative reasoning judge*, not scalar score.
- **PRISM** (2606.09078): process reward models have a hidden over-crediting bias (plausible-but-wrong steps) — relevant if AAB ever scores intermediate reasoning; contrastive/relative comparison fixes it (−22% false positives).
- **Contemporary AI lacks imagination** (2606.08251, Jun 2026, 25k scientist ratings): **reasoning models roam a wider hypothesis space than non-reasoning "hivemind" models** — supports using a reasoning synthesizer for a diversity-respecting verdict; but automated LLM-judges agree only weakly with expert judgment (don't over-trust the verdict).

### MoA / trace-level synthesis vs voting — with strong/reasoning models
- **Beyond Consensus: Trace-Level Synthesis in MoA** (2605.29116, May 2026 — a C3 cite, now central): the **"aggregation paradox"** — an LLM aggregator that reads *complete reasoning traces* recovers correct solutions even when agents unanimously agree; beneficial corrections outweigh harmful ones. Majority voting has a ceiling perturbation diversity can't raise. **A single model with perturbation-induced trace variation outperforms heterogeneous model pools** across structured reasoning, PhD science, competition math, competitive programming. "The unit of aggregation should be the reasoning trace, not the answer." Self-Consistent MoA: always synthesize, never gate on consensus, with anchored-refinement non-degradation guarantees.
- **Selection Bottleneck** (2603.20324, Mar 2026): there's a crossover threshold s*; **judge-based selection beats MoA-style synthesis by +0.631 win-rate** in single-round generate-then-select; homogeneous Self-MoA wins under synthesis. Diverse pool + good selector = 0.810 WR vs single model. Implication: *selector/judge quality matters more than generator diversity* — invest in the orchestrator, not just more members.
- **Multi-Agent Reasoning is Pareto-optimal** (2605.01566, May 2026): at equal compute, MoA beats self-consistency by +2.7pp and debate by +1.3pp; multi-agent gains persist where self-consistency saturates. Design rule: MoA is most efficient when #parallel generations > #sequential aggregations.
- **Pyramid MoA** (2602.19509): **context-anchoring effect** — passing *correct* sub-agent reasoning into the aggregator improves accuracy up to **+19.2pp**, but passing *incorrect* reasoning degrades it up to **−18.0pp**. Critical caveat: trace-level synthesis is double-edged; a confidently-wrong member trace can poison the verdict.
- **Debate amplifies judge bias** (2505.19477, original C3 cite): still stands as the caution — multi-agent/debate panels of judges can amplify rather than cancel bias. Pair with the above: prefer *parallel diverse traces + one strong reasoning synthesizer* over *adversarial debate of judges*.

---

## What changed vs pre-reasoning

1. **Direction of position bias flipped** for reasoning judges (later-position preference, 2504.09946) — pre-reasoning lore was first-position bias. Position randomization is still mandatory; you can no longer assume "pick A" is the default error.
2. **New bias class**: "superficial reflection bias" — reasoning-shaped filler text manipulates reasoning judges. Pre-reasoning judges didn't have a thinking-trace to be fooled by.
3. **Capability ⊥ fairness confirmed at scale** (2604.22891, 2606.19544): bigger/reasoning ≠ less biased; some thinking models have the *worst* self-preference. The first sweep's "judges are biased" stands; the hope that frontier reasoning would dissolve it is refuted.
4. **But the MoA trace-synthesis result got stronger and cheaper**: 2605.29116 shows single-model + perturbation trace diversity beats heterogeneous pools — you don't need many vendors, you need many *traces* and one good reasoning aggregator.
5. **New tool available**: trained reasoning/generative reward judges (RM-R1/J1/JudgeLRM) — not directly usable in AAB (no fine-tuning; shelling to `claude`), but validates that *prompting the orchestrator to produce an explicit rubric+critique before the verdict* is the right shape.

---

## Updated AAB wiring (the Verdict synthesizer / orchestrator as a reasoning judge)

AAB orchestrator today: one-shot `claude -p`, no `--agent`, `allowedTools:[]`, `maxTurns:1`, defaults to `fastModel` (haiku) for the gate/post-round. The **Board Verdict synthesis is the highest-stakes judge call** and should be treated differently from the cheap clarification gate.

**1. Synthesize over full traces, not over answers/votes (CONFIRM 2605.29116, 2602.19509).**
Feed the orchestrator each member's *complete reasoning/response*, not a compressed one-line stance or a tally. AAB already persists full member responses in rounds — pass them verbatim to the synthesizer. Do **not** add a majority-vote shortcut; "always synthesize." This is the single most supported change.

**2. Use the reasoning model (Opus 4.x extended thinking) for the Verdict, not haiku.**
The gate can stay cheap; the verdict is where reasoning judges earn their keep (RM-R1, 2605.01566). Per repo memory [[quality-trumps-cost]], spend tokens on the synthesizer. Consider routing only the final verdict synthesis to `primaryModel` with thinking enabled.

**3. Extended thinking does NOT remove the need for debias scaffolding — keep it.** Specifically:
   - **Randomize / swap member order** when presenting traces to the synthesizer (position bias persists, direction now later-biased — 2504.09946, 2606.19544). Cheap insurance.
   - **Make the synthesizer emit an explicit rubric/criteria + per-member critique BEFORE the verdict** (decomposed/structured eval cut self-preference 31.5% — 2604.22891; structured rubric is the dominant debias lever — 2604.23178; RM-R1 mechanism). This fits the existing strict-JSON contract: add a `criteria` and `perMemberAssessment` field that must precede `verdict` in `llm-response-schemas.ts`.
   - **Add a self-reflection pass** for the verdict ("re-examine whether your synthesis over- or under-weighted any member"): self-reflection was the most effective LRM debias (2504.09946).
   - **Guard against trace poisoning** (Pyramid MoA −18pp from a wrong trace): instruct the synthesizer to flag and down-weight internally-inconsistent or unsupported member traces rather than averaging them in. The verdict prompt should ask "which member chains are well-supported?" — anchored-refinement style.

**4. Don't make the orchestrator grade its own prior output.**
Self-preference is attenuated when judging *other* models' work (2606.20093, 2604.14892) but real for self-judging. AAB's synthesizer judging distinct board members is in the safe regime — preserve that; never let it re-grade a verdict it itself authored without a fresh framing.

**5. Selector quality > member diversity (2603.20324).**
AAB's lever is the orchestrator, not adding more board members. A strong reasoning synthesizer over a modest panel beats a big diverse panel with weak synthesis. Resist "add more agents"; invest the prompt-engineering and model budget in the verdict call.

**6. For high-stakes verdicts, multi-trial the synthesis (2606.13685).**
Single-shot judging flips ~14% of the time. Optionally run the verdict synthesis 2-3× (or with perturbed member ordering) and reconcile — Self-Consistent MoA over the *synthesis* step. Gate this behind a `--high-stakes` flag to respect token budget defaults.

**7. Prefer parallel-trace synthesis over adversarial judge-debate.**
Debate amplifies judge bias (2505.19477). AAB's current parallel members + single synthesizer is the right topology — do **not** evolve toward members debating to a verdict; keep generation parallel and synthesis singular.

**Does extended thinking reduce the need for debias tricks?** No — it changes which tricks matter. Drop nothing; the highest-value additions are (a) structured rubric-before-verdict, (b) self-reflection pass, (c) explicit trace-quality weighting. Position-swap stays mandatory but with recalibrated expectations (later-bias).

**Still MoA trace-level?** Yes, more so than under C3. The trace is the unit of aggregation; reasoning models make the *aggregator* better, not the bias smaller.

---

## Sources

arXiv (R7 sweep results in `docs/research/raw-findings/arxiv/results/R7-*.md`):
- 2504.09946 — Assessing Judging Bias in Large Reasoning Models (Apr 2025)
- 2606.19544 — Reliability without Validity: large-scale LLM-as-judge eval incl. Apr 2026 frontier
- 2604.22891 — Quantifying & Mitigating Self-Preference Bias of LLM Judges (v4 Jun 2026)
- 2604.23178 — Judging the Judges: Bias Mitigation Strategies (Apr 2026)
- 2606.13685 — The Coin Flip Judge (reliability/bias)
- 2606.20093 — Self-Preference Weak/Absent under Genuine Authorship (Jun 2026)
- 2604.14892 — Can LLMs Score Medical Diagnoses? (LLM Jury, no self-preference, v3 Jun 2026)
- 2605.30459 — Can LLM Teams Play What?Where?When? (captain over rationales, no self-preference)
- 2605.29116 — Beyond Consensus: Trace-Level Synthesis in MoA (aggregation paradox) [C3 cite]
- 2603.20324 — Selection Bottleneck in Multi-Agent LLM Pipelines
- 2605.01566 — Multi-Agent Reasoning is Pareto-Optimal Test-Time Scaling
- 2602.19509 — Pyramid MoA (context-anchoring ±19pp)
- 2606.09078 — PRISM: Hidden Bias of Process Reward Models
- 2606.08251 — Contemporary AI lacks imagination (reasoning models wider hypothesis space)
- 2505.19477 — Judging with Many Minds (debate amplifies judge bias) [C3 cite]

Training-judge / generative-reward line (web):
- 2505.02387 — RM-R1: Reward Modeling as Reasoning (reasoning RM > scalar/bigger)
- 2505.10320 — J1: Incentivizing Thinking in LLM-as-a-Judge via RL (position-bias-targeted)
- 2504.00050 — JudgeLRM: Large Reasoning Models as a Judge
- 2505.14268 — Think-J: Learning to Think for Generative LLM-as-a-Judge
- 2509.03419 — Curse of Knowledge (complex context biases judges; Qwen3-Thinking strongest SPB)
- 2410.21819 — Self-Preference Bias in LLM-as-a-Judge (pre-reasoning baseline)
