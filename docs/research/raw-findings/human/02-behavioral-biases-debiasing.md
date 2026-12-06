# Behavioral Economics, Cognitive Biases & Debiasing — Research for AAB

Research subagent #2 of the AAB decision-intelligence literature sweep. Angle: **what biases wreck decisions, what actually debiases them (with empirical support), and how to wire those mechanisms into AAB's panel + verdict.**

## Angle & methods

- arXiv via local client (queries on debiasing/overconfidence, LLM calibration, behavioral econ, multi-agent debate/deliberation; cats cs.HC, cs.CL, econ.GN, cs.GT). Digests saved under `arxiv/results/02-*.md`.
- WebSearch/WebFetch on: *Noise* + Mediating Assessments Protocol; pre-mortem (Klein/Kahneman); Morewedge debiasing-training boot camp; Tetlock/superforecasting (Brier, base rates, outside view); consider-the-opposite limits/replication; LessWrong calibration-training takeaways.
- Bias toward *empirically tested* interventions, and toward the LLM-specific literature because AAB's "panel" is a set of correlated Claude instances — many human-group debiasing findings transfer, but several invert (sycophancy, artificial consensus).

## Key frameworks & findings

### The biases that actually wreck business decisions
Kahneman/Tversky's program: System 1 (fast, associative, WYSIATI — "What You See Is All There Is") vs System 2 (slow, effortful); **prospect theory** (loss aversion ~2x, reference-dependence, probability weighting → distorted risk-taking). The load-bearing biases for an advisory board:
- **Overconfidence / overprecision** — confidence intervals too narrow; the single most robust, most damaging bias. This is AAB's central exposure (lever 2).
- **Anchoring** — first number/frame dominates; in a panel, the first member's stance anchors the rest.
- **Confirmation bias** — seeking confirming evidence; in multi-round debate, agents reinforce an early consensus.
- **Planning fallacy** — inside-view time/cost estimates; counter = outside view / reference class.
- **Availability, framing, sunk cost, hindsight, groupthink.** Project-management survey of the top ten: arXiv:2202.00125.

### *Noise* (Kahneman, Sibony, Sunstein, 2021) — the signal-vs-noise distinction
Most judgment error decomposes into **bias** (shared, directional) + **noise** (scatter: different judgments of identical cases). Boards obsess over bias but ignore noise, which is often larger. Two noise types: *level noise* (some members systematically high/low) and *pattern noise* (idiosyncratic case-by-case). **Decision hygiene** = noise-reduction practices whose payoff is invisible (like handwashing). Core hygiene rules:
1. **Aggregate independent judgments** — members estimate *privately first*, before hearing each other; averaging independent estimates cancels noise. Discussion-first destroys this (anchoring + cascades).
2. **Decompose** into structured, separately-scored criteria.
3. **Sequence information** — withhold irrelevant/anchoring info until needed.
4. **Use relative/comparative scales**, not absolute.
5. **Mediating Assessments Protocol (MAP)** — break the decision into independent "mediating assessments," each scored on its own (ideally by different people/with fact-based evidence), discussed one at a time, and a *holistic judgment delayed to the very end*. Designed explicitly with noise mitigation as the primary objective. (theuncertaintyproject.org/tools; en.wikipedia.org/wiki/Noise)

### What actually works to debias (empirical support)
- **Pre-mortem / prospective hindsight (Klein 2007; Mitchell, Russo & Pennington 1989)** — imagining the plan *has already failed* and listing reasons raises correct identification of future-outcome reasons ~**30%**; a 178-student study found pre-mortems reduced plan overconfidence more than pros/cons or critical review. Kahneman endorses it as one of few practical defenses against overconfidence + groupthink. **Strong support; cheap; prompt-able.** (lever 3, pre-mortem)
- **Outside view / reference-class forecasting (Kahneman & Tversky; Flyvbjerg)** — anchor estimates in base rates of comparable past cases before adjusting. LessWrong practitioner consensus: "calibration training + always start with the base rate gets a large fraction of the gains"; **ensembling several weak outside views beats one brittle one.** (lever 5, quantification)
- **Superforecasting (Tetlock, Good Judgment Project)** — calibration is *trainable and measurable*. Brier score decomposes into **calibration** (stated p ≈ observed frequency) + **resolution** (discrimination). Superforecasters ~**0.166** Brier vs ~0.259 regulars. Practices: granular probabilities, base rates first, frequent feedback, post-mortems, updating in small increments. (lever 2 + 4)
- **Consider-the-opposite / consider-an-alternative** — reliably reduces anchoring and overconfidence; among the best-validated single prompts. Caveat: *can backfire* if you force too many counter-reasons (fluency reverses the effect) — keep it bounded (~2-3 reasons).
- **Debiasing training (Morewedge et al. 2015, *Policy Insights*; field replication 2019)** — a single serious-game or video intervention produced **medium-to-large** persistent reductions (games ≥ -31.9%, videos ≥ -18.6%) in confirmation bias, bias blind spot, anchoring, fundamental attribution — sustained 2-3 months. Personalized **feedback + practice** drove the game's edge over passive video. Implication for AAB: *feedback loops* (lever 4) matter more than warnings.
- **MAP / independent-then-aggregate** — the structural fix for noise; strong theoretical grounding, growing field evidence.

### LLM-specific calibration & multi-agent findings (critical — AAB's panel is correlated LLMs)
- **LLMs are systematically overconfident; alignment makes it worse.** Instruction-tuning/RLHF degrades calibration vs base models; chat template adds an **"ownership bias"** — models are up to **26% more confident in their own answers** than identical answers framed as a user's. Fix: elicit confidence by reframing the model's own answer as user input (arXiv:2606.03437). Confidence is also miscalibrated by a **hard-easy effect** — overconfident on hard items, *under*confident on easy ones (arXiv:2605.23909, Moore et al.).
- **Verbalized self-reported confidence is unreliable; more reasoning can make it worse.** "Don't Think Twice!" (arXiv:2508.15050): extended reasoning *worsens* calibration; **retrieval/evidence (89.3%) beats pure reasoning (48.7%)** for confidence accuracy. RLVR produces extreme overconfidence (arXiv:2601.13284). Dunning-Kruger pattern: worse models are more overconfident (arXiv:2603.09985).
- **Multi-agent debate ≠ free improvement.** Vanilla MAD often *underperforms majority vote*; under homogeneous agents + uniform updates it can't reliably improve (arXiv:2601.19921). What fixes it: **(i) diversity of initial viewpoints, (ii) explicit calibrated confidence communication.** Diverse model families beat one model role-played N ways (arXiv:2410.12853; 2511.07784: "intrinsic reasoning strength and group diversity are the dominant drivers").
- **Sycophancy / conformity / artificial consensus is the dominant failure mode.** "Peacemaker or Troublemaker" (arXiv:2509.23055): inter-agent sycophancy collapses debates into premature consensus, yielding *lower* accuracy than single-agent. "Social Laboratory" (arXiv:2510.01295): agents converge to semantic agreement μ>0.88 **even without instruction**. "12 Angry AI Agents" (arXiv:2605.01986): 17/18 runs hung — **anchoring is the dominant failure mode**; RLHF intensity, not capability, governs deliberative flexibility. "Preserving Disagreement" (arXiv:2604.26561): heterogeneous models cut first-choice concentration 70.9%→46.1%. MAD also **amplifies** position/verbosity/bandwagon bias after round 1 (arXiv:2505.19477). Majority pressure suppresses independent correction (arXiv:2511.07784).

## Proven vs contested

**Well-supported:** pre-mortem/prospective hindsight; outside view / base rates; calibration training + feedback (Tetlock); consider-the-opposite (bounded); independent-judgment-then-aggregate / noise reduction (MAP); decomposition; for LLMs — model/viewpoint diversity, evidence-grounding over more reasoning, reframing-own-answer to cut ownership bias.

**Contested / limited:** general cross-domain debiasing transfer is hard (weather forecasters calibrated in-domain stay overconfident on trivia); **mere warnings barely work** without feedback/practice; consider-the-opposite **backfires** if over-applied; some classic effects (framing) show **mixed replication**; calibration *feedback alone* with proper scoring rules did **not** improve calibration in one 2025 study (Wiley FF&S) — so calibration needs design, not just a number. Net: AAB should prefer **structural/process** interventions (who speaks when, independent-first, forced dissent) over **exhortation** ("be less biased").

## Wiring into AAB (concrete, mapped to surfaces & the 6 levers)

1. **Independent-first round (decision hygiene → levers 1,2).** Make round 1 genuinely independent: each member answers *blind* to the others (the engine already does one `runMember` per member — ensure round-1 prompts do **not** include peer responses). Persist these as the un-anchored priors. Only round 2+ shows peers. This directly attacks anchoring + the μ>0.88 artificial-consensus collapse. Touch: `build-user-message.ts` / `conversation-flow.ts startDiscussion`.

2. **Honest confidence, not self-report (lever 2).** Replace word-counting "consensus" and uncalibrated self-confidence with: (a) each member emits a **numeric probability + an 80% range** for the key claim; (b) compute the **Board Verdict confidence from the *dispersion* of independent estimates** (tight cluster = high confidence; wide = low), not from the loudest member; (c) mitigate LLM ownership bias by eliciting each member's confidence on *another* member's claim framed as user input. Add to zod schema (`llm-response-schemas.ts`) + `storage/types.ts`. This is the cheapest highest-leverage change.

3. **Built-in red-team / pre-mortem member (lever 3).** Add a mandatory **Devil's Advocate / pre-mortem pass** before the verdict: a dedicated persona (or a forced orchestrator step) that assumes "this decision failed 12 months later — list the top reasons," plus a **consider-the-opposite** prompt bounded to 2-3 strongest counter-arguments. Counters sycophantic collapse + overconfidence; ~30% better risk identification. New agent file + orchestrator gate step.

4. **Diversity over echo (levers 1,6).** Since all members are Claude (correlated errors), engineer diversity *structurally*: assign **distinct reasoning methods/personas** (base-rate forecaster, prospect-theory risk-framer, first-principles, red-team) and explicitly instruct independent stance-taking. Detect and *flag* premature consensus (semantic agreement too high too early) rather than rewarding it. The "count the word agree" consensus metric should be replaced by **dispersion of positions + a disagreement-preserved flag.**

5. **Outside-view + EV scaffolding in persona reasoning (levers 5,6).** Inject a required reasoning scaffold into member prompts: "State the **reference class / base rate** first; give a probability and an EV range; *then* adjust for case specifics." Surfaces in the Board Verdict/decision brief as an explicit base-rate line. Pairs with the decision coach.

6. **Close the loop with calibration scoring (lever 4).** Log each decision's stated probabilities; when outcomes are recorded later, compute **Brier scores per member and per board** and feed back ("member X is systematically overconfident on hard calls"). This is the only thing the training literature shows actually *moves* calibration (feedback + practice > warnings). Ties outcome-tracking to the wiki/coach surfaces.

## Sources

arXiv: 2606.03437 (overconfident in own responses / ownership bias) · 2605.23909 (Moore et al., confidence calibration, hard-easy effect) · 2508.15050 (over-reasoning impairs calibration) · 2601.13284 (RLVR overconfidence) · 2603.09985 (Dunning-Kruger in LLMs) · 2601.19921 (MAD: confidence + diversity) · 2410.12853 (diversity of thought) · 2511.07784 (can LLMs really debate; majority pressure) · 2509.23055 (sycophancy in MAD) · 2510.01295 (social laboratory, μ>0.88) · 2605.01986 (12 Angry AI Agents) · 2604.26561 (preserving disagreement / heterogeneity) · 2505.19477 (bias amplification in MAD judges) · 2202.00125 (top-ten PM biases) · 2508.18600 (bias-adjusted LLM agents via behavioral econ).

Web:
- Noise / decision hygiene / MAP — https://en.wikipedia.org/wiki/Noise:_A_Flaw_in_Human_Judgment · https://www.theuncertaintyproject.org/tools/the-mediating-assessments-protocol · https://www.tosummarise.com/decision-hygiene/
- Pre-mortem — https://en.wikipedia.org/wiki/Pre-mortem · https://www.edge.org/response-detail/27174 (Klein) · https://www.whiteark.com.au/thought-leadership-1/prospective-hindsight-and-the-pre-mortem
- Morewedge debiasing training — https://marketing.wharton.upenn.edu/wp-content/uploads/2019/12/01.06.2020-Morewedge-Carey-PAPER-DebiasingTransferstotheField.pdf · https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.629354/full (retention/transfer review)
- Superforecasting / Brier / outside view — https://aiimpacts.org/evidence-on-good-forecasting-practices-from-the-good-judgment-project/ · https://www.lesswrong.com/posts/oRTzrjJDss6twSnBD/takeaways-from-calibration-training · https://grokipedia.com/page/Reference_class_forecasting
- Consider-the-opposite limits / replication — https://www.sciencedirect.com/science/article/pii/S0377221722003046 (overprecision debiasing, mixed) · https://pmc.ncbi.nlm.nih.gov/articles/PMC8397507/ · https://onlinelibrary.wiley.com/doi/full/10.1002/ffo2.199 (calibration feedback didn't help)
