# Forecasting, Calibration & Probabilistic Judgment — Research for AAB Lever #2 (Honest Confidence)

## Angle & methods

This is the core research stream for AAB's lever #2: replacing uncalibrated self-reported confidence and "consensus = counting agree" with **honest, scored, aggregated probabilistic judgment**. Scope: Tetlock/Good Judgment Project (GJP) superforecasting practices; proper scoring rules (Brier, log); calibration measurement (ECE, reliability diagrams); reference-class / outside-view forecasting (Kahneman, Flyvbjerg); Fermi decomposition; Bayesian updating; words-of-estimative-probability; aggregation (extremizing, weighting). Methods: 5 arXiv queries (~140 papers, digests in `arxiv/results/03-forecasting-{a..e}.md` + `.json`), plus web research on GJP/Tetlock, Flyvbjerg reference-class, scoring-rule math, NIC verbal-probability scales, and extremizing literature.

The crucial reframe for AAB: a board member's "confidence" today is a vibe. The forecasting literature says confidence is only meaningful if it is (a) **expressed as a probability**, (b) **decomposable** (calibration vs. resolution), (c) **scorable against outcomes**, and (d) **aggregated by a principled rule, not a vote count**. Every recommendation below pushes AAB from opinion-counting toward measurable probabilistic judgment.

---

## Key frameworks & findings

### 1. What superforecasters actually do (GJP, Tetlock & Gardner 2015)

The Good Judgment Project (IARPA tournament, 2011–2015) ran ~1M forecasts from thousands of volunteers. Findings, with numbers:

- **Brier scores**: superforecasters/teams scored **0.14–0.25**; GJP's aggregate beat the control group by **>60%** and the intelligence community (with classified access) by **25–30%**. Top forecasters were **~30% better** than intelligence officers.
- **Comparison-class (outside view) is the single highest-correlated practice**: forecasters who anchored on a base rate / reference class averaged **Brier 0.17 vs. 0.26** for the next-best practice. This is the empirical backbone of lever #5 (base rates) feeding lever #2.
- **One hour of probabilistic-reasoning training improved Brier scores by 6–11%** over control, persistently. Training content: probabilistic reasoning, taking the outside view, avoiding base-rate neglect, Fermi decomposition, post-mortems.
- **Granularity matters**: superforecasters were calibrated to ~0.01 — using fine increments (e.g. 73% not "70%") measurably beat rounding. Coarse buckets *destroy* resolution.
- **Frequent small updates**: "number of predictions per question" was the #2 success factor. Belief-updating in small Bayesian steps (with occasional large jumps on big news) beats set-and-forget.
- **Active open-mindedness / dragonfly eye**: aggregating many perspectives inside one head. Intelligence helps only up to a threshold; *disposition* (treating beliefs as hypotheses to test, not treasures to protect) dominates.
- **Teaming + aggregation**: teams beat individuals; the GJP "elitist" algorithm weighted forecasters by track record and update frequency, then **extremized** the weighted average.

### 2. Proper scoring rules — the math AAB needs

- **Brier score** (binary): `BS = (1/N) Σ (p_i − o_i)²`, where `p_i` = forecast prob, `o_i` ∈ {0,1} outcome. Range 0 (perfect) to 1 (perfectly wrong); 0.25 = always saying 50%. **Strictly proper** (minimized by reporting your true belief — no incentive to game).
- **Murphy/Yates decomposition**: `BS = Reliability − Resolution + Uncertainty`.
  - *Reliability (calibration)*: do your 70%s happen 70% of the time? (lower = better)
  - *Resolution*: do you say different probabilities for events that actually differ? (higher = better — this is what separates a skilled forecaster from one who always says the base rate)
  - *Uncertainty*: irreducible, `= ō(1−ō)`, the climatological baseline.
- **Log score**: `−ln(p_assigned_to_actual_outcome)`. Also strictly proper; punishes confident wrongness brutally (→ ∞ as p→0). Used by Metaculus and most LLM-forecasting benchmarks (log loss). More tail-sensitive than Brier.
- **Calibration metrics for the panel**: Expected Calibration Error (ECE), Brier, reliability diagrams. CCPS (arXiv 2505.21772) reduced ECE ~55% / Brier ~21% on LLMs; isotonic regression recalibration is the standard cheap post-hoc fix.
- **Brier Skill Score** `BSS = 1 − BS_forecaster/BS_baseline` — measures lift over a naive base-rate forecaster; the right "is this panel actually adding value?" metric.

### 3. Words of estimative probability (verbal→numeric)

Sherman Kent's 1964 scale (the canonical anchor): **Almost certain 93% (±6); Probable 75% (±12); Chances about even 50% (±10); Probably not 30% (±10); Almost certainly not 7% (±5).** The documented failure mode: the *same word is read very differently by different people* (huge variance — "likely" ranges 55–90% across readers). Lesson for AAB: **never let members express confidence in words alone — force a number, optionally with a standardized word attached.**

### 4. Reference-class forecasting / outside view (Kahneman; Flyvbjerg)

The empirically strongest cure for the planning fallacy and optimism bias. Flyvbjerg's 3 steps (adopted as official UK Dept. for Transport guidance 2004): (1) identify a reference class of ~20–30 past similar cases; (2) establish the outcome distribution for that class; (3) adjust the current estimate by an *uplift* toward that distribution. Flyvbjerg's data: rail cost forecasts off by 44%, bridges/tunnels 33%, roads 20% — all systematically optimistic. The discipline: **start from the base rate, then adjust inside-view, not the reverse.**

### 5. Fermi estimation & Bayesian updating

Superforecasters decompose intractable questions into estimable sub-quantities (Fermi-ize), assign a base rate, then update incrementally as evidence arrives (`posterior ∝ prior × likelihood`). The practice AAB can operationalize: require members to state a **prior/base rate first**, then list what would move it up or down.

### 6. LLM-specific calibration evidence (directly load-bearing — these are *our* models)

- **LLMs are systematically overconfident when verbalizing confidence**, imitating human patterns (Xiong et al., *Can LLMs Express Their Uncertainty?*, arXiv 2306.13063, ICLR 2024). Mitigations that work: human-inspired prompts, sampling multiple responses + consistency, better aggregation. White-box beats black-box only narrowly (AUROC 0.605 vs 0.522).
- **Verbalized confidence reliability depends heavily on *how you ask*** (Yang et al., arXiv 2412.14737) — but well-calibrated scores *are* extractable with the right prompt method. Concrete, actionable for AAB's prompt builders.
- **Overprecision**: LLMs are badly uncalibrated on numeric interval questions; 90% CIs are too narrow; refinement doesn't fix it (Bahaj et al., arXiv 2504.12098).
- **Epistemic uncertainty > verbalized confidence as an error predictor**: the Beta-Bernoulli Calibrator (Dai et al., arXiv 2605.27668) shows model *variance/disagreement* predicts forecast error better than the model's stated confidence. Strong argument for AAB to derive confidence from **inter-member disagreement**, not (only) self-report.
- **Deliberation helps — but only across *diverse* models** (Schneider & Schramm, *Wisdom of Deliberating AI Crowds*, arXiv 2512.22625): letting diverse LLMs review each other's forecasts cut log loss ~4% (p=0.017); homogeneous copies gained nothing. AAB's distinct personas are an asset here; cloning one model is not.
- **AIA Forecaster (arXiv 2511.07678)** reached human-superforecaster parity on ForecastBench using exactly the AAB-shaped recipe: agentic search + a **supervisor agent that reconciles disparate forecasts** + **statistical calibration to counter LLM behavioral biases**. An ensemble of AIA + market consensus beat either alone. This is essentially a blueprint for AAB's Verdict layer.
- **"Capability is a liability" at the tail** (Merrill et al., arXiv 2605.22672): more capable models give *worse* distributional forecasts on superlinear/tail-risk questions, over-extrapolating the upper tail. Implication: AAB should use **continuous, tail-inclusive scoring**, not single-threshold pass/fail, and red-team optimistic extrapolations (ties to lever #3).
- **Multi-persona swarm + confidence-weighted Bayesian aggregation** outperformed single-model calibration on Polymarket (PolySwarm, arXiv 2604.03888; PolySwarm/PolyBench). Confidence-weighted combination + extremizing is the aggregation pattern to copy.

### 7. Aggregation: extremizing & weighting

A plain average of forecasts is provably **sub-optimal and under-confident** when forecasters have diverse information (Satopää & Ungar, arXiv 1506.06405). The fix: **extremize** — push the pooled estimate away from 0.5 toward 0/1 by a factor reflecting information diversity. GJP used track-record-weighted averaging + extremizing. Caveat: extremizing too hard on correlated/redundant forecasters hurts; meta-belief recalibration (Sciencedirect 2024) is the robust variant.

---

## Proven vs contested

**Well-established / proven:**
- Brier & log are strictly proper; Brier decomposition into calibration/resolution/uncertainty is standard.
- Reference-class forecasting reduces optimism bias (decades of Flyvbjerg infrastructure data + Kahneman).
- Short probabilistic-reasoning training improves accuracy 6–11% (GJP RCT).
- Granular probabilities + frequent updating + outside-view anchoring = better Brier (GJP structural model).
- LLMs are overconfident in verbalized confidence (multiple replications).
- Plain averaging is under-confident; some extremizing helps (theory + GJP practice).

**Contested / nuanced:**
- *How much* to extremize — over-extremizing correlated forecasters backfires; no universal factor.
- Whether LLM forecasting "matches superforecasters" — evaluation is plagued by **temporal leakage / lookahead bias** (Paleka et al. 2506.00723, 2412.18544; Gao et al. 2512.23847; "Simulated Ignorance Fails" 2601.13717). Claims of parity should be treated skeptically; use contamination-free or consistency-based eval.
- Whether *deliberation* among models helps universally — only for diverse models with distributed info.
- Verbal probability bands — no single agreed numeric mapping; variance across readers is the whole problem.
- More-capable ≠ better-calibrated on tail risks (inverse scaling).

---

## Wiring into AAB (concrete)

**A. Elicit calibrated probabilities from each member (lever #2 + #6).**
Extend the member JSON contract (`src/core/parsing/llm-response-schemas.ts` + `src/storage/types.ts`) so each member returns, per claim/recommendation:
- `probability` (integer 0–100, **forbid 50 as a cop-out unless justified**, encourage granularity — not just deciles),
- `base_rate` (the outside-view anchor the member started from) + `reference_class` (one line: "what class of past cases is this like?"),
- `key_updates` (1–3 factors that moved them off the base rate, ± direction) — this operationalizes Bayesian updating,
- `confidence_interval` for any numeric quantity (and warn that LLM 90% CIs run narrow — instruct members to widen).
Prompt design must follow the calibration-prompt findings (arXiv 2306.13063 / 2412.14737): ask for the base rate *first*, then the adjusted probability; sample/critique to fight overconfidence. Build this in `build-user-message.ts`.

**B. Derive panel confidence from disagreement, not self-report.**
Per arXiv 2605.27668 and 2306.13063, the *spread* of member probabilities is a better error signal than any single stated confidence. Compute, in `conversation-flow.ts` / a new `src/core/forecasting/aggregate.ts`: the mean, the **dispersion** (sd/IQR of member probabilities), and flag "high stated confidence + high disagreement" as a **caution badge** in the Verdict. Replace "consensus = count of 'agree'" with this.

**C. Aggregate by extremized, (optionally track-record-)weighted pooling — not voting.**
Pool member probabilities via weighted average, then **extremize** toward 0/1 by a modest factor (start conservative, ~1.5–2.5, tunable) per Satopää-Ungar; reduce extremizing when members are correlated/homogeneous (the homogeneous-deliberation null result). Present the pooled probability + a verbal band (Kent scale) so the Verdict reads "Likely (≈72%), panel spread 60–85%." This is the headline number for the synthesized Board Verdict (lever #1).

**D. Score it and close the loop (lever #4).**
When a decision later resolves, compute **Brier and log scores** per member and for the panel aggregate, plus a **Brier Skill Score** vs. the stated base rate. Persist to a calibration ledger (mirror the existing JSONL token-usage pattern under `<workspace>/forecasts/`). Over time, build per-member **reliability diagrams** so the orchestrator can weight historically-better-calibrated members more and surface "this board runs 12% overconfident" — turning AAB into a *learning* board. This is the single highest-leverage feature and the entire payoff of lever #2.

**E. Make outside-view mandatory + standardize verbal probability.**
Bake reference-class forecasting into persona reasoning (lever #6): every persona prompt requires "state the base rate / reference class before your inside view." Ship a fixed Kent-style word↔number table in the wiki and the Verdict renderer (`src/ui/render-discussion.ts`) so words and numbers are never divorced. Add a lightweight Fermi-decomposition instruction for quantitative questions.

---

## Sources (arXiv IDs + URLs)

**arXiv (digests in `arxiv/results/03-forecasting-{a..e}.md`):**
- 2306.13063 — Can LLMs Express Their Uncertainty? Confidence Elicitation (ICLR 2024) — overconfidence + mitigations
- 2412.14737 — On Verbalized Confidence Scores for LLMs — reliability depends on prompt
- 2504.12098 — Gauging Overprecision in LLMs — narrow CIs, refinement doesn't help
- 2505.21772 — CCPS: Calibrating LLM Confidence (ECE −55%, Brier −21%)
- 2605.27668 — Beta-Bernoulli Calibrator — epistemic uncertainty beats verbalized confidence
- 2511.07678 — AIA Forecaster — superforecaster parity via search + supervisor + calibration
- 2512.22625 — Wisdom of Deliberating AI Crowds — diverse-model deliberation cuts log loss
- 2605.22672 — Is Capability a Liability? — inverse scaling on tail forecasts
- 2604.03888 / 2604.14199 — PolySwarm / PolyBench — confidence-weighted Bayesian swarm aggregation
- 2506.00723, 2412.18544, 2512.23847, 2601.13717 — eval pitfalls / temporal leakage / consistency checks
- 2402.07862 — AI-Augmented Predictions (Tetlock et al.) — LLM assistant raises human accuracy 24–28%
- 1506.06405 / 1501.06943 — Combining & Extremizing forecasts (information diversity)
- arXiv 1302.2544, 1303.7400 — Flyvbjerg, outside view / large infrastructure projects

**Web:**
- GJP good forecasting practices — https://aiimpacts.org/evidence-on-good-forecasting-practices-from-the-good-judgment-project/
- The Good Judgment Project — https://en.wikipedia.org/wiki/The_Good_Judgment_Project
- Reference class forecasting — https://en.wikipedia.org/wiki/Reference_class_forecasting
- Flyvbjerg, Curbing Optimism Bias / RCF in Practice — https://www.researchgate.net/publication/233258056
- Brier score (decomposition) — https://en.wikipedia.org/wiki/Brier_score
- Words of estimative probability (Kent scale + variance problem) — https://en.wikipedia.org/wiki/Words_of_estimative_probability
- Statements of Estimative Probability — https://www.globalsecurity.org/intell/ops/probability.htm
- Principled extremizing of aggregated forecasts (EA Forum) — https://forum.effectivealtruism.org/posts/biL94PKfeHmgHY6qe/
- Robust recalibration via meta-beliefs — https://www.sciencedirect.com/science/article/abs/pii/S0169207024000992
- Superforecasting summary — https://admiredleadership.com/book-summaries/superforecasting/
