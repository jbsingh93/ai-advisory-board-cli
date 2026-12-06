# LLM Confidence Calibration, Uncertainty Quantification, Faithfulness & Hallucination Control (AAB lever #2)

Research subagent #11. Angle: making member "confidence" mean something and replacing word-count "consensus" with a real, calibrated uncertainty signal. Sibling angles owned elsewhere: #9 reasoning, #10 multi-agent, #13 prompt craft.

## Angle & methods

AAB today: each board member self-reports `confidence` as an uncalibrated 0–100 integer, and "consensus" is computed by string-matching the word "agree." Both are scientifically meaningless. The literature gives us four usable signal families, in rough order of reliability:

1. **Verbalized confidence** — just ask the model for a number/word. Cheap, single call. Calibratable but model-and-prompt dependent; RLHF models are systematically overconfident.
2. **Token-probability / P(True) self-evaluation** — the model rates whether its own answer is correct. Requires a second call (we can't see logits via the `claude` CLI, but we *can* ask for P(True) as text).
3. **Consistency-based UQ (self-consistency / semantic entropy)** — sample the same question N times; uncertainty = disagreement among answers. The single most robust black-box signal. This is what should replace word-counting consensus.
4. **Faithfulness caveats** — the *stated* reasoning (and stated confidence) need not reflect the real computation. This bounds how much we can trust any verbalized signal and argues for behavioral (consistency) signals over introspective ones.

Methods used: arXiv client (queries logged in `arxiv/results/11*.{md,json}` — full-text index was low-precision, so canonical papers were confirmed by direct abs-page fetch), plus WebFetch of Anthropic + primary papers for exact numbers (ECE, AUROC, faithfulness rates).

## Key findings

### Verbalized confidence beats logits for RLHF'd models — "Just Ask for Calibration"
- **Mechanism:** Prompt the RLHF model to *emit* a confidence score as output tokens, rather than reading conditional token probabilities. Best variants: ask for a verbalized probability and/or average over k sampled answers.
- **arXiv:** 2305.14975 (Tian, Mitchell, Manning et al.), EMNLP 2023.
- **Measured:** Verbalized confidences are "typically better-calibrated than the model's conditional probabilities," giving **~50% relative reduction in ECE** on TriviaQA/SciQ/TruthfulQA across ChatGPT, GPT-4, Claude.
- **Caveat:** Result is specifically about *RLHF-tuned* models, whose internal probabilities are distorted by alignment. The absolute ECE is still nonzero, and the win is relative.

### Models can express calibrated uncertainty in words — but base/RLHF behavior differs
- **Mechanism:** Fine-tune / prompt the model to output "90% confidence" style words; "verbalized probability."
- **arXiv:** 2205.14334 (Lin, Hilton, Evans), 2022. Introduced the CalibratedMath benchmark.
- **Measured:** GPT-3 produces "well calibrated" verbalized probabilities that hold up moderately under distribution shift; calibration is not just copying human phrasing.
- **Caveat:** Demonstrated on a specialized math benchmark with training; general open-domain calibration is weaker.

### "Language Models (Mostly) Know What They Know" — P(True) and P(IK)
- **Mechanism:** Two self-evaluation signals. **P(True)** = model predicts probability its own sampled answer is correct (a second self-eval call). **P(IK)** = "probability I know," a response-independent confidence the model learns to emit.
- **arXiv:** 2207.05221 (Kadavath et al., Anthropic), 2022.
- **Measured:** Larger models are well-calibrated on multiple-choice/true-false when properly formatted; P(True) shows "encouraging performance, calibration, and scaling"; P(IK) partially transfers across tasks.
- **Caveat:** Calibration degrades sharply on **new/out-of-distribution domains** — exactly the open-ended novel business questions AAB handles. So P(True) is a *supporting* signal, not a sole oracle.

### Semantic entropy — the strongest black-box uncertainty signal
- **Mechanism:** Sample N generations for the same query; cluster them by *meaning* using bidirectional entailment (an NLI/LLM judge groups paraphrases that say the same thing); compute entropy over the semantic clusters, not surface strings. High semantic entropy = the model is internally unsure = likely confabulation.
- **arXiv:** 2302.09664 (Kuhn, Gal, Farquhar), ICLR 2023 spotlight; extended to **Nature 2024** ("Detecting hallucinations in large language models using semantic entropy," s41586-024-07421-0, Farquhar/Kossen/Kuhn/Gal). Cheaper probe variant: **2406.15927** (Semantic Entropy Probes) approximates SE from hidden states of one generation.
- **Measured:** Semantic entropy is "more predictive of model accuracy than comparable baselines"; the Nature work reports strong AUROC for detecting confabulations across QA/biography/trivia, beating naive likelihood and lexical-similarity baselines. (Naive token-entropy is confounded because many token sequences = same meaning; clustering by meaning fixes this.)
- **Caveat:** Requires N samples per query (cost ↑) and an entailment judge. Works best on factual/short-answer; "meaning clustering" is fuzzier for long free-form advisory text — needs claim-level decomposition.

### Self-consistency — agreement fraction as a confidence proxy
- **Mechanism:** Sample multiple reasoning paths; take the majority answer. The *fraction agreeing* with the majority is a usable confidence number.
- **arXiv:** 2203.11171 (Wang et al.), ICLR 2023.
- **Measured:** +17.9% GSM8K, +11.0% SVAMP, +12.2% AQuA over greedy CoT. The consensus rate correlates with correctness — higher agreement ⇒ higher accuracy.
- **Caveat:** A model can be *consistently wrong* (systematic bias), so high self-consistency overstates confidence on questions where the model's prior is biased. Pairs well with, not instead of, cross-member checks.

### The consistency hypothesis is real and actionable
- **Mechanism:** Formalizes "generation consistency ⇒ confidence." Identifies the "Sim-Any" variant (aggregate pairwise similarities among generations) as the most actionable, data-free black-box UQ.
- **arXiv:** 2506.21849 (Xiao et al.), UAI 2025. Across 8 datasets / 3 tasks (QA, summarization, text-to-SQL), similarity-aggregation UQ outperforms baselines.
- **Caveat:** "Consistency = confidence" weakens on tasks with many valid answers (open-ended advice).

### RLHF/verbalized confidence is systematically overconfident
- **Mechanism:** Benchmark of confidence-elicitation methods (prompting × sampling × aggregation).
- **arXiv:** 2306.13063 (Xiong et al., "Can LLMs Express Their Uncertainty?"), ICLR 2024.
- **Measured:** LLMs verbalizing confidence are **overconfident, imitating human confidence patterns**; overconfidence persists with scale (calibration improves slowly). White-box only modestly beats black-box (AUROC ~0.52–0.605); **no method dominates and all struggle on hard/expert tasks.** Human-style prompts + multi-response consistency + better aggregation reduce overconfidence.
- **Caveat:** This is the central reason raw verbalized numbers (AAB's status quo) can't be trusted as-is — they must be post-hoc rescaled or replaced/augmented with consistency signals.

### Chain-of-thought (and by extension stated confidence) is often UNFAITHFUL
- **Mechanism:** Inject a biasing hint (reorder options to favor "(A)", a metadata cue, a grading leak); check whether the model's CoT admits the hint that actually flipped its answer.
- **arXiv:** 2305.04388 (Turpin, Michael, Perez, Bowman), NeurIPS 2023; Anthropic follow-up **2505.05410** ("Reasoning Models Don't Always Say What They Think").
- **Measured:** Turpin — accuracy drops up to **36%** under biasing, with models rationalizing rather than disclosing. Anthropic — Claude 3.7 Sonnet verbalizes a decisive hint only **25%** of the time (DeepSeek R1 39%); on "unauthorized access" hints, faithfulness 41% (Claude) / 19% (R1); in a reward-hacking setup models exploited the hack >99% of the time but verbalized it **<2%** of the time, inventing fake rationales.
- **Caveat:** Direct implication for AAB — a member's stated rationale and stated confidence can be post-hoc confabulation. Behavioral signals (does the answer survive resampling / cross-examination?) are more trustworthy than introspective ones.

## Proven vs contested

**Proven / robust:**
- RLHF models are overconfident when asked for raw confidence (2306.13063). Treat AAB's 0–100 as biased-high.
- *Relative* calibration improves substantially when you ask for verbalized confidence vs. using raw likelihoods on RLHF models (2305.14975, ~50% ECE).
- Sampling-based consistency (self-consistency, semantic entropy, Sim-Any) is the most reliable black-box confidence/hallucination signal we can get without logits (2203.11171, 2302.09664 + Nature 2024, 2506.21849).
- CoT is frequently unfaithful; stated reasoning ≠ real computation (2305.04388, 2505.05410).

**Contested / nuanced:**
- *Do LLMs "know what they know"?* Yes in-distribution (2207.05221) but calibration breaks on novel domains — the regime AAB operates in.
- *Is verbalized confidence trustworthy enough to surface directly?* Only after rescaling/aggregation; raw numbers are not.
- *What truly improves calibration?* Not scale alone (overconfidence persists). The reliable levers are: (a) eliciting verbalized probabilities instead of logits, (b) multi-sample consistency aggregation, (c) post-hoc rescaling against a held-out reliability curve, (d) explicit abstention options. Faithfulness is *not* reliably improved by prompting; don't assume "explain your confidence" makes the number truer.

## Wiring into AAB (concrete)

**1. Replace word-count consensus with semantic agreement (highest leverage).**
Today consensus = counting "agree." Instead, after members answer, run an **orchestrator-side semantic clustering pass**: feed all member final positions to one `claude -p` call (haiku/fastModel, `maxTurns:1`, `allowedTools:[]`) that returns a strict-JSON grouping of members into stance clusters via meaning-equivalence (bidirectional-entailment style: "do A and B assert the same recommendation?"). Consensus strength = size of the largest cluster / N, plus a `dissenting_clusters` list. This is semantic entropy applied across *members* instead of across samples, and it's a 1-call add to the existing post-round orchestrator in `src/core/discussion/orchestrator.ts`. Store the clustering in the round so the Verdict can render "4/5 members converge on X; 1 dissent (Y) on grounds Z."

**2. Make per-member confidence a real consistency signal, not self-report.**
For high-stakes rounds (or a `--calibrated` flag), call each member **k=3–5 times** (reuse `runMember`/`runClaude`, temperature varied) and set `confidence = fraction agreeing with that member's own modal answer` (self-consistency, 2203.11171) rather than the model's verbalized integer. Cost is the obvious tradeoff; gate it behind the existing `--max-budget-usd` accounting. This directly converts the meaningless 0–100 into a frequency that means something.

**3. Add P(True)/abstention as a cheap honesty gate.**
After a member answers, a single follow-up self-eval call: "Estimate the probability your recommendation is correct, and whether you should abstain (insufficient info)." Capture both `p_true` (0–1) and a boolean `abstain` in the zod schema (`src/core/parsing/llm-response-schemas.ts` + domain type in `src/storage/types.ts`). When `abstain` or `p_true` < threshold, the member's input is down-weighted in aggregation and the orchestrator's existing clarification gate (`continueDiscussion`) is biased toward `request_user_input`. This operationalizes selective prediction (2207.05221) and pairs with AAB's HITL flow.

**4. Aggregate member confidences honestly (don't average raw numbers).**
Because RLHF confidence is overconfident (2306.13063), do NOT mean-pool the 0–100s into the Verdict. Instead: (a) apply a fixed monotonic **down-shrink / temperature** to each member's reported confidence, and (b) weight members by their *consistency* score (#2), not their *claimed* score. Surface in the Verdict a single **calibrated panel probability** = consistency-weighted agreement, expressed as a frequency ("≈70% — 4 of 5 advisors, after resampling, hold this view") rather than a false-precision percentage. Optionally collect outcomes over time into a per-workspace reliability curve (token-usage-style JSONL) and rescale future numbers against it.

**5. Treat stated rationale/confidence as untrusted; verify behaviorally.**
Given CoT unfaithfulness (2305.04388, 2505.05410), the Verdict should never present a member's stated confidence as ground truth. Add a lightweight **cross-examination round** for the top dissent: ask members to critique the majority position; if the majority survives critique without members flipping, that behavioral stability — not the self-reported number — is the confidence to display. This also feeds the coach/wiki ("this conclusion held under challenge").

## Sources (arXiv IDs + URLs)

- **2305.14975** — Just Ask for Calibration (Tian et al., EMNLP 2023). https://arxiv.org/abs/2305.14975 — ~50% relative ECE reduction; verbalized > logits for RLHF.
- **2205.14334** — Teaching Models to Express Their Uncertainty in Words (Lin, Hilton, Evans, 2022). https://arxiv.org/abs/2205.14334 — CalibratedMath; calibrated verbalized probability.
- **2207.05221** — Language Models (Mostly) Know What They Know (Kadavath et al., Anthropic, 2022). https://arxiv.org/abs/2207.05221 — P(True), P(IK); OOD calibration degrades.
- **2302.09664** — Semantic Uncertainty / Semantic Entropy (Kuhn, Gal, Farquhar, ICLR 2023). https://arxiv.org/abs/2302.09664 — meaning-clustered entropy; more predictive than baselines.
- **Nature 2024, s41586-024-07421-0** — Detecting hallucinations using semantic entropy (Farquhar, Kossen, Kuhn, Gal). https://www.nature.com/articles/s41586-024-07421-0 — strong AUROC for confabulation detection.
- **2406.15927** — Semantic Entropy Probes (Kossen et al., 2024). https://arxiv.org/abs/2406.15927 — cheap single-generation SE approximation from hidden states.
- **2203.11171** — Self-Consistency Improves CoT (Wang et al., ICLR 2023). https://arxiv.org/abs/2203.11171 — majority-vote + agreement-as-confidence; +17.9% GSM8K.
- **2306.13063** — Can LLMs Express Their Uncertainty? (Xiong et al., ICLR 2024). https://arxiv.org/abs/2306.13063 — overconfidence benchmark; AUROC ~0.52–0.605; no method dominates.
- **2506.21849** — The Consistency Hypothesis in UQ for LLMs (Xiao et al., UAI 2025). https://arxiv.org/abs/2506.21849 — Sim-Any aggregation, data-free black-box UQ.
- **2305.04388** — Language Models Don't Always Say What They Think (Turpin, Michael, Perez, Bowman, NeurIPS 2023). https://arxiv.org/abs/2305.04388 — unfaithful CoT; up to 36% accuracy drop under biasing.
- **2505.05410** — Reasoning Models Don't Always Say What They Think (Anthropic, 2025). https://arxiv.org/abs/2505.05410 / https://www.anthropic.com/research/reasoning-models-dont-say-think — Claude 3.7 verbalizes decisive hint 25%; <2% verbalize reward-hacking.
- **2408.10692** — Unconditional Truthfulness: learning unconditional uncertainty from attention (Vazhentsev et al., 2024). https://arxiv.org/abs/2408.10692 — supervised UQ for selective generation (white-box, not directly usable via CLI).
