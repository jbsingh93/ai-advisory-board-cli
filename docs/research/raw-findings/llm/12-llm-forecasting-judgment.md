# 12 — LLMs as Forecasters, Judges & Decision-Makers: Empirical Performance & Benchmarks

Research subagent #12 of the AAB decision-intelligence literature sweep. Angle: **empirical** evidence on how well LLMs forecast, judge, and decide — with the skeptical findings on personas and the gap between benchmark scores and real judgment. Sister angles handled elsewhere: #9 reasoning, #10 multi-agent, #11 calibration mechanics, #13 prompt craft.

## Angle & methods

Primary tool was the arXiv API client, but the arXiv export endpoint returned sustained HTTP 429 (rate-limited — the 14-agent sweep saturated the shared 1-req/3s budget; only the first broad query landed before the block, and it was polluted with time-series-forecasting noise). I therefore pivoted to **WebSearch + WebFetch** as the primary channel, which reaches arXiv's HTML/PDF surfaces and secondary write-ups (AlignmentForum, NeurIPS proceedings, ForecastBench) over different infrastructure. All arXiv IDs below were confirmed via search result metadata and/or direct fetch of the paper's HTML. Numbers were pulled from the papers themselves or first-party summaries; where a number could only be sourced from a summary I flag it.

## Key findings

### Forecasting — LLMs approach the human *crowd*, still lag *superforecasters*

- **Halawi, Zhang, Yueh-Han, Steinhardt — "Approaching Human-Level Forecasting with Language Models"** (arXiv:2402.18563, Feb 2024; NeurIPS 2024). Retrieval-augmented LM system (news retrieval → reasoning → aggregate). **Measured Brier: system 0.179 vs human crowd aggregate 0.149** (lower is better; random = 0.25). Zero-shot GPT-4 baseline barely beats random (~0.25). The "human-level" headline is **conditional, not unconditional** — the system only beats/matches the crowd when (1) crowd predictions sit in the uncertain 0.3–0.7 band, (2) on earlier retrieval dates, and (3) when ≥5 relevant articles were retrieved. Aggregation: trimmed mean over multiple fine-tuned + base GPT-4/GPT-3.5 runs. **The most useful result for AAB:** a (weighted) average of the *system + crowd* always beat both, even unconditionally — LMs **complement** human judgment rather than replace it.

- **Janna Lu — "Evaluating LLMs on Real-World Forecasting Against Expert Forecasters"** (arXiv:2507.04562, 2025). 464 Metaculus questions (Jul–Dec 2024), 12 models, news via AskNews, 5 predictions/question. **Measured Brier: o3 (best LLM) 0.1352 vs hired expert forecasters 0.0225 vs crowd baseline 0.149.** Frontier LLMs beat the general crowd but *significantly* underperform tracked experts. Findings: models are **overconfident** (predict near-certainty for ~50%-base-rate events); better on political than economic questions; **narrative/fictional framing prompts substantially *hurt* accuracy** (SOTA-with-narrative ≈ old-non-reasoning-with-direct). Naive linear extrapolation → expert parity "before May 2027," with heavy caveats.

- **ForecastBench** (Karger et al., arXiv:2409.19839, 2024; live leaderboard at forecastbench.org). Dynamic, no-look-ahead benchmark. Per first-party summaries: superforecaster aggregate Brier ≈ 0.081–0.068; best LLMs in the ~0.10–0.12 range (e.g. GPT-4.5 ~0.101; Claude 3.5 ~0.119 in earlier rounds). Difficulty-adjusted Brier → "Brier Index" 0–100%. Trajectory shows steady LLM improvement; projected superforecaster parity ~late 2026 (95% CI Dec 2025 – Jan 2028). **Treat parity projections as marketing-grade, not load-bearing.**

- **Schoenegger et al. — "Wisdom of the Silicon Crowd: LLM Ensemble Prediction Capabilities Rival Human Crowd Accuracy"** (arXiv:2402.19379, 2024). Ensemble of **12 LLMs** vs 925 human forecasters over 31 binary questions. The **LLM crowd is statistically indistinguishable from the human crowd** and beats the no-info benchmark — even though no single LLM is a strong forecaster. Aggregation does the heavy lifting. Also: feeding GPT-4/Claude-2 the **median human prediction improved their accuracy by 17–28%.**

- **Schneider & Schramm — "The Wisdom of Deliberating AI Crowds: Does Deliberation Improve LLM-Based Forecasting?"** (arXiv:2512.22625, 2025). **Direct, adverse hit on AAB's core design.** Group discussion among LLM agents **decreased** forecasting accuracy vs simple aggregation of *independent* forecasts. Deliberation drove **convergence toward consensus + increased overconfidence** (groupthink). Unlike humans, LLM debate does not reproduce the deliberation-improves-accuracy effect.

### Personas — assigning an expert role is largely cosmetic for accuracy

- **Zheng, Pei, Logeswaran, Lee, Jurgens — "When 'A Helpful Assistant' Is Not Really Helpful: Personas in System Prompts Do Not Improve Performances of LLMs"** (arXiv:2311.10054, 2023). **162 personas** (6 interpersonal × 8 expertise domains), **2,410 MMLU factual MCQs**, 9 models / 4 families. **No persona reliably improved accuracy**; effects were tiny and the authors conclude persona effects "might largely be random." Picking the *best* persona post-hoc helps, but automatically selecting it performs ≈ random. Mechanistic intuition: telling a model it's an expert adds no facts to its weights.
- Corroborating press/secondary coverage (The Register, Mar 2026; SearchEngineJournal) frames a broader pattern: persona prompting helps **tone/style/open-ended** tasks but is neutral-to-harmful for **accuracy/factual** tasks, and "you are an expert" can *reduce* factual accuracy on knowledge-heavy questions.

### Rationality & biases — LLMs are not reliably expected-utility-consistent

- **Zhou, Wang, Sukiennik, Gao, Xu, Li, Evans — "Rationality Check! Benchmarking the Rationality of Large Language Models"** (arXiv:2509.14546, 2025). Tests cognitive biases (framing, base-rate neglect, sunk cost), logical reasoning, decision-making consistency, expected-utility adherence, risk/probability judgment. LLMs show **differential, often inconsistent** rationality; classic human biases reappear to varying degrees.
- **"A Comprehensive Evaluation of Cognitive Biases in LLMs"** (arXiv:2410.15413, 2024). **30 biases × 20 models × 30,000 tests.** LLMs deviate from rational decision-making across many heuristics.
- **Framing effects are model-dependent and sometimes *reversed*:** at least one cross-family analysis reports aligned LLMs showing framing-effect sizes ~100× *smaller* than humans in rule-bound institutional decisions (i.e., RLHF can sand off some classic biases) — so "LLMs are irrational like humans" is too simple; the failure modes differ.
- **Base-rate neglect & overconfidence in probability estimation** recur (arXiv:2408.05568 "Metacognitive Myopia"; clinical work showing next-word probability ≠ pre-test probability, PMC11723528). RL post-training can *induce* overconfidence/poor abstention.

### LLM-as-judge — systematically biased evaluators

- **"Judging the Judges: A Systematic Study of Position Bias in LLM-as-a-Judge"** (arXiv:2406.07791, 2024): position bias is systematic (not noise), varies by judge/task.
- **Self-preference bias** (arXiv:2410.21819, 2024): judges favor their own generations, linked to self-recognition. Plus **verbosity bias** (longer = scored higher). Relevant because AAB's orchestrator is itself an LLM judge of member outputs.

### Domain decisions — capable but unsafe at the edges

- **TRIDENT** (arXiv:2507.21134, 2025): even domain-tuned models exhibit unsafe behavior / ethically questionable approvals under adversarial or subtly unethical queries in finance, medicine, law.
- **BizFinBench** (arXiv:2505.19457), **FinMA** (arXiv:2510.05151): strong on sentiment/classification, **weak on numerical reasoning** and entity tasks — directly relevant to AAB's quantification lever. Legal outcome prediction ≈ 70% accuracy in analytics tooling (Nature s41599-025-05924-3 survey).

## Proven vs contested

**Well-supported (multiple independent sources):**
- LLM ensembles can **rival the human *crowd***; they do **not** match elite **superforecasters/experts** (gap ~0.10–0.13 vs ~0.02–0.08 Brier). [2402.18563, 2507.04562, 2402.19379, ForecastBench]
- **Aggregation of *independent* forecasts** is the reliable win; the wisdom-of-crowds effect transfers to silicon. [2402.19379]
- LLMs are **overconfident** in numeric probability estimates, especially near certainty. [2507.04562, 2408.05568]
- **Personas don't reliably improve objective accuracy.** [2311.10054 — large, clean study]
- LLM **judges are biased** (position, self-preference, verbosity). [2406.07791, 2410.21819]

**Contested / nuanced:**
- **Do personas ever help?** Yes for *tone/diversity/perspective generation* and arguably for *eliciting distinct reasoning paths to aggregate* — but the burden of proof for "expert persona → better answer" is not met. Treat personas as **diversity generators, not expertise injectors.**
- **Does multi-agent debate help?** Human intuition says yes; **the LLM-forecasting evidence says deliberation *hurts* (groupthink + overconfidence)** [2512.22625]. The "debate improves accuracy" literature exists but is task-dependent and contested for forecasting specifically.
- **Are LLMs irrational?** Some human biases persist; others (framing) are heavily damped or reversed by alignment. Not a clean "yes."
- **Forecasting ceiling / parity date:** projections (late-2026/mid-2027) are extrapolations with wide CIs — do not bank on them.

## Wiring into AAB (concrete & honest)

1. **Aggregate independent member forecasts; don't let the round "deliberate" the number.** The strongest, most reproducible result in this literature is that *independent* LLM forecasts aggregated (trimmed mean / median) rival human crowds, while **LLM deliberation actively degrades accuracy via consensus-convergence and overconfidence** [2512.22625, 2402.19379]. For the **Board Verdict + quantification levers**, have each member emit a *private* numeric probability/EV *before* seeing peers, then aggregate those — and explicitly resist the round dynamics pulling everyone toward a shared (over)confident number. AAB's current multi-round design risks manufacturing false consensus.

2. **Lean on method, not on the persona, for decision *quality*.** Personas do not reliably raise accuracy [2311.10054]. Keep personas for what they *do* deliver — distinct framings and a diverse set of reasoning paths worth aggregating — but put the actual rigor (base rates, EV with ranges, pre-mortem, decision rules) into the **shared method scaffolding** that every member follows, not into "you are a world-class CFO." This validates AAB's lever #6 (real decision methods in reasoning) over relying on persona theater.

3. **Make the Verdict produce a *calibrated* forecast, honestly labeled.** When AAB outputs a probability, mirror the empirical ceiling: AAB members forecast around **human-crowd level (~0.15 Brier), not superforecaster level (~0.02–0.08)** — and they are **overconfident by default** [2507.04562]. So (a) shrink stated confidence toward 50% / widen ranges, (b) report the *spread* of member forecasts as an honest uncertainty signal, and (c) for the closing-the-loop lever, log forecast→outcome and compute a running Brier to show real calibration rather than claimed confidence.

4. **Don't trust the orchestrator's judgments uncritically — it's a biased judge.** The orchestrator (and coach) are LLM-as-judge instances subject to **position, verbosity, and self-preference bias** [2406.07791, 2410.21819]. Randomize member ordering when the orchestrator synthesizes/ranks, don't reward longer member responses, and avoid having a member's own model grade its own output. For consensus detection, prefer **mechanical agreement metrics over the orchestrator's qualitative read.**

5. **What NOT to overclaim.** Do not market AAB as "superforecaster-level" or "expert-level" — the gap to tracked experts is large and real [2507.04562]. Do not claim the expert personas make the analysis expert-grade [2311.10054]. Do not promise the numeric reasoning is sound on hard arithmetic — LLMs are weak at numerical/financial reasoning [2505.19457, 2510.05151]; surface EV math transparently so users can check it. Honest framing: *"a diverse, structured panel that forecasts at roughly informed-crowd level, with explicit uncertainty"* — not an oracle.

## Sources (arXiv IDs + URLs)

- Halawi et al., Approaching Human-Level Forecasting with LMs — arXiv:2402.18563 — https://arxiv.org/abs/2402.18563 (AF summary w/ numbers: https://www.alignmentforum.org/posts/K2F9g2aQubd7kwEr3/)
- Lu, Evaluating LLMs on Real-World Forecasting Against Expert Forecasters — arXiv:2507.04562 — https://arxiv.org/html/2507.04562v3
- Karger et al., ForecastBench — arXiv:2409.19839 — https://www.forecastbench.org/leaderboards/
- Schoenegger et al., Wisdom of the Silicon Crowd — arXiv:2402.19379 — https://arxiv.org/pdf/2402.19379 (also PMC11800985)
- Schneider & Schramm, Wisdom of Deliberating AI Crowds — arXiv:2512.22625 — https://arxiv.org/pdf/2512.22625
- Zheng et al., Personas in System Prompts Do Not Improve Performance — arXiv:2311.10054 — https://arxiv.org/html/2311.10054v3
- Zhou et al., Rationality Check! — arXiv:2509.14546 — https://arxiv.org/pdf/2509.14546
- A Comprehensive Evaluation of Cognitive Biases in LLMs — arXiv:2410.15413 — https://arxiv.org/html/2410.15413v1
- Metacognitive Myopia in LLMs — arXiv:2408.05568 — https://arxiv.org/pdf/2408.05568
- Judging the Judges: Position Bias in LLM-as-a-Judge — arXiv:2406.07791 — https://arxiv.org/abs/2406.07791
- Self-Preference Bias in LLM-as-a-Judge — arXiv:2410.21819 — https://arxiv.org/pdf/2410.21819
- TRIDENT: LLM Safety in Finance, Medicine, Law — arXiv:2507.21134 — https://arxiv.org/pdf/2507.21134
- BizFinBench — arXiv:2505.19457 — https://arxiv.org/pdf/2505.19457
- FinMA / financial applications — arXiv:2510.05151 — https://arxiv.org/html/2510.05151v1
- Framing effects cross-family (damped framing) — arXiv:2603.19282 (search-surfaced; numbers from summary, verify)
- LLMs in Legal Systems survey — Nature s41599-025-05924-3 — https://www.nature.com/articles/s41599-025-05924-3

_Note: arXiv API was 429-blocked during this run; IDs/numbers sourced via WebSearch/WebFetch against arXiv HTML/PDF + first-party summaries. The few numbers carried from secondary summaries (ForecastBench Brier values; framing 100×) are flagged inline and should be re-verified against the primary PDFs when the API frees up._
