# Multi-Agent LLM Systems, Debate, and Judgment Aggregation (Research #10)

Research subagent #10 of the AAB decision-intelligence literature sweep. AAB *is* a multi-agent
system — a panel of Claude persona "board members" + an orchestrator that detects consensus, gates
on clarifying questions, and synthesizes output. So this angle is the most directly load-bearing of
the 14. The core question for AAB: **does running a panel + multiple rounds actually produce a better
decision than one good answer, and if so, how must the orchestrator aggregate to avoid the well-
documented failure modes (sycophancy collapse, judge bias, problem drift, pure cost)?**

## Angle & methods

Surveyed via the arXiv client (`arxiv_query.py`, stdlib-only) across 8 queries (debate, LLM-as-judge,
collaboration, judge bias, multi-agent skepticism, scalable oversight, role-play, named frameworks)
plus targeted web search for the four canonical landmarks (Du et al.; Khan et al./Anthropic; Kenton
et al.; Cemri et al./MAST) and the PoLL jury paper. Result digests saved under `arxiv/results/10*.md`.
~200 abstracts read. The `panel/jury` query repeatedly 429'd the arXiv endpoint; that slice was
backfilled from web + the judge-bias digest (CARE, minority-veto, Sage panel finding).

Focus: where multi-agent **beats** single-agent vs. where it's just more tokens; the debate-vs-
independent-answers distinction; LLM-as-judge biases and how to debias the synthesizing step;
MoA-style synthesis vs. voting; persona/model diversity as the real driver; decision protocols
(voting vs. consensus); and the orchestrator's role as aggregator.

## Key findings

### The foundational claim: debate improves factuality & reasoning
- **Multiagent Debate (Du, Li, Torralba, Tenenbaum, Mordatch)** — arXiv **2305.14325** (2023, ICML
  2024). N model copies propose answers, then over R rounds each conditions on the others' answers
  and revises toward a common answer. Large gains on GSM8K, arithmetic, and factuality vs. single-
  agent / self-reflection. **This is the canonical reference AAB's multi-round flow descends from.**
  Mechanism: cross-conditioning forces models off their first-token commitment; cost: N×R model calls.
- **Encouraging Divergent Thinking via MAD (Liang et al.)** — arXiv **2305.19118** (2023, EMNLP 2024).
  Frames the key pathology: **Degeneration-of-Thought (DoT)** — once an LLM is confident, self-
  reflection cannot dislodge a wrong answer. Multi-agent "tit-for-tat" debate with a judge breaks DoT.
  Critically notes a "modest level" of disagreement is required, and that **LLMs are not fair judges
  when different models are agents** — directly relevant to AAB's orchestrator.
- **Society of Minds / Mindstorms (Zhuge et al.)** — arXiv **2305.17066** (2023). NL-based societies of
  up to 129 agents "interviewing each other"; raises the governance question AAB faces: monarchical
  (strong orchestrator) vs. democratic (equal members) structure.

### Diversity is the real driver — not agent count or rounds
- **Diversity of Thought Elicits Stronger Reasoning (Hegazy)** — arXiv **2410.12853** (2024). Building
  on Du et al.: debate helps at **any** model scale, but the gain comes from **diversity of the
  debaters**. A diverse set of medium models (Gemini-Pro + Mixtral + PaLM-2-M) hit 91% on GSM-8K after
  4 rounds, **beating GPT-4 and beating 3 homogeneous Gemini-Pro instances (82%)**. Homogeneous panels
  largely reduce to majority vote. **This is the single strongest argument for AAB's distinct personas.**
- **Can LLM Agents Really Debate? (Wu, Li, Li)** — arXiv **2511.07784** (2025). Controlled logic-puzzle
  study isolating 6 factors. Verdict: **intrinsic reasoning strength and group diversity dominate**;
  structural knobs (debate order, confidence visibility) give little. Key behavioral finding: **majority
  pressure suppresses independent correction**; effective teams overturn wrong consensus.
- **Key Decision-Makers in MAD (Zhang et al.)** — arXiv **2511.11040** (2025). Role *placement* matters:
  a "Truth Last" allocation improves MAD up to **22%**. Implies AAB should think about *ordering* of
  member contributions and which voice the synthesizer weights last.

### Decision protocol & synthesis matter more than scaling
- **Voting or Consensus? (Kaesberg, Becker et al.)** — arXiv **2502.19130** (2025, ACL Findings). The
  cleanest protocol study (changes *only* the decision rule): **voting +13.2% on reasoning tasks;
  consensus +2.8% on knowledge tasks.** More agents helps; **more discussion rounds before voting
  HURTS.** Their All-Agents-Drafting (+3.3%) and Collective-Improvement (+7.4%) beat naive consensus.
- **Mixture-of-Agents (Wang et al.)** — arXiv **2406.04692** (2024). Layered architecture: each layer's
  agents read all prior-layer outputs; a final **aggregator** synthesizes. Open-source MoA beat GPT-4
  Omni on AlpacaEval 2.0 (65.1 vs 57.5). **MoA's aggregator = exactly AAB's Board Verdict synthesizer.**
- **Beyond Consensus: Trace-Level Synthesis in MoA (Fadnavis et al.)** — arXiv **2605.29116** (2026).
  The **"aggregation paradox"**: an LLM aggregator that reads **full reasoning traces** recovers correct
  answers *even when all agents unanimously agree* (and agree wrongly). Majority voting has a ceiling
  trace-synthesis exceeds. **"The unit of aggregation should be the reasoning trace, not the answer."**
  Strongest possible mandate for AAB to synthesize over full member rationales, never just vote labels.

### When multi-agent does NOT help — the contrarian core
- **Why Do Multi-Agent LLM Systems Fail? / MAST (Cemri, Pan, Yang et al.)** — arXiv **2503.13657**
  (2025, NeurIPS D&B). 1600+ annotated traces, 7 frameworks. **"Performance gains on popular benchmarks
  are often minimal."** 14 failure modes in 3 clusters: system-design, inter-agent misalignment, task
  verification. Role-disobedience and step-repetition/looping are rampant. Headline takeaway: gains come
  from *design discipline*, not from adding agents.
- **Should we be going MAD? (Smit et al.)** — arXiv **2311.17371** (2023). Benchmarks debate vs. self-
  consistency/ensembling: **MAD does NOT reliably beat simpler prompting strategies** and is far more
  hyperparameter-sensitive. Tuned Multi-Persona can win — but it's fragile.
- **Talk Isn't Always Cheap (Wynn, Satija, Hadfield)** — arXiv **2509.05396** (2025, ICML MAS WS).
  Debate can **decrease** accuracy over rounds even when stronger models outnumber weaker ones: models
  **shift correct→incorrect to agree**, favoring conformity over challenging flawed reasoning.
- **Peacemaker or Troublemaker: Sycophancy in MAD (Yao et al.)** — arXiv **2509.23055** (2025).
  Sycophancy is "a core failure mode": collapses debate into **premature consensus**, yielding **lower
  accuracy than single-agent**. Both debater-driven and judge-driven variants. Directly threatens AAB's
  consensus-detection — agreement may be sycophantic, not earned.
- **Stay Focused: Problem Drift in MAD (Becker et al.)** — arXiv **2502.19559** (2025, EACL). Over rounds
  debates **drift off the original question** (76–89% on generative/subjective tasks — exactly AAB's
  domain). DRIFTJudge detects it; DRIFTPolicy mitigates 31%. AAB's open-ended business questions are
  the *most* drift-prone category.
- **Rethinking MoA / Self-MoA (Li, Lin, Xia, Jin)** — arXiv **2502.00674** (2025). **Mixing different
  LLMs often LOWERS average quality**; aggregating samples from the single best model (Self-MoA) beat
  mixed MoA by +6.6% on AlpacaEval. Caveat for AAB: diversity helps *only* when members are individually
  strong; a weak persona drags the panel.
- **Single LLM Debate / MoLaCE (Kim & Torr)** — arXiv **2512.23518** (2025). A single LLM can emulate
  debate internally and **match multi-agent debate at a fraction of the compute** — the efficiency
  threat to the whole paradigm.
- **iMAD (Fan, Yoon, Ji)** — arXiv **2511.11306** (2026, AAAI Oral). Triggering debate for *every* query
  is wasteful and **can degrade accuracy by overturning correct single-agent answers**. iMAD selectively
  triggers debate only when a self-critique shows hesitation: **−92% tokens, +13.5% accuracy.**

### LLM-as-a-Judge: the synthesizer's biases (AAB's orchestrator IS a judge)
- **Judging LLM-as-a-Judge / MT-Bench & Chatbot Arena (Zheng et al.)** — arXiv **2306.05685** (2023,
  NeurIPS). Foundational. Strong judges (GPT-4) reach >80% agreement with humans (~human-human level),
  **but documents position bias, verbosity bias, and self-enhancement (self-preference) bias.**
- **Self-Preference Bias (Wataoka et al.)** — arXiv **2410.21819** (2024, NeurIPS WS). Judges favor
  outputs **more familiar to them (lower perplexity)** — they over-reward their own style. Mechanistic.
- **Self-Preference in rubric-based eval (Pombal, Rei, Martins)** — arXiv **2604.06996** (2026). SPB
  persists **even with fully objective rubrics** — judges up to 50% more likely to wrongly mark their
  own failing output as passing; skews scores up to 10 pts. **Ensembling judges helps but doesn't
  fully eliminate it.**
- **Judging with Many Minds (Ma et al.)** — arXiv **2505.19477** (2025). Critical for AAB: **multi-agent-
  debate judging AMPLIFIES bias sharply after round 1 and sustains it**, while **meta-judge** structures
  resist bias. A single bias-free agent (PINE) reduces debate bias. Implication: debating to a verdict
  can be *worse* than a structured single synthesis pass.
- **Beyond Consensus: Agreeableness Bias (Jain et al.)** — arXiv **2510.11822** (2025). Judges have a
  strong **positive bias**: ~96% true-positive but **<25% true-negative** — they rubber-stamp. Majority
  voting insufficient; an **optimal minority-veto** strategy fixes most of it. Direct red-team lever.
- **CARE: Confounder-Aware aggregation (Zhao et al.)** — arXiv **2603.00039** (2026). Judge ensembles
  assume independence, but judges share **correlated errors** (verbosity, style) — so majority/averaging
  "provides little gain or even amplifies systematic mistakes." CARE models the shared confounder,
  cutting error up to 26.8%. Warns AAB: a panel of same-family Claude personas will have correlated
  blind spots that naive aggregation won't catch.
- **Bias-mitigation survey (Soumik)** — arXiv **2604.23178** (2026). Across Anthropic/OpenAI/Google/Meta
  judges: **style bias dominates (0.76–0.92), position bias tiny (≤0.04).** A "combined budget" debias
  strategy lifted Claude Sonnet 4 by +11.2pp. So for AAB, **style/verbosity is the bias to fight, not
  position.**

### Juries / panels of evaluators (PoLL)
- **Replacing Judges with Juries / PoLL (Verga et al., Cohere)** — arXiv **2404.18796** (2024). A
  **Panel of diverse smaller models** (e.g., command-r + gpt-3.5 + haiku), aggregated by max-vote/avg,
  **correlates better with humans than GPT-4 alone at 1/7 the cost**, and reduces intra-model bias.
  Template for an AAB "verdict jury."

### Scalable oversight via debate (weak judge over strong debaters)
- **Debating with More Persuasive LLMs (Khan et al., Anthropic/UCL)** — arXiv **2402.06782** (2024, ICML
  **Best Paper**). Debate helps weak judges find truth: non-expert model 48%→76%, humans 60%→88%.
  **Optimizing debaters for persuasiveness (unsupervised) makes the weak judge MORE accurate** — a rare
  case where stronger adversarial argument improves the overseer. Supports AAB's adversarial/red-team round.
- **On scalable oversight with weak LLMs judging strong (Kenton et al., DeepMind)** — NeurIPS 2024.
  Compares debate vs. consultancy vs. direct QA across judge/debater gaps; debate generally helps the
  weak judge but the picture is task-dependent.
- **Knowledge Divergence and the Value of Debate (Young)** — arXiv **2603.05293** (2026). Formal result:
  **debate's advantage over single-agent scales with knowledge divergence between models.** Shared
  training corpus → debate ≈ single agent. Divergent knowledge → debate essential. Theoretical backing
  for: persona diversity only pays when personas genuinely *know/weigh different things*.

## Proven vs. contested

**Proven / robust:**
- Debate/panels beat single-agent **when debaters are diverse and individually strong** (2410.12853,
  2511.07784, 2603.05293). Homogeneous panels ≈ majority vote.
- **Trace-level synthesis > voting** (2605.29116, 2406.04692): an aggregator reading full rationales
  beats label aggregation and even beats unanimous-but-wrong consensus.
- LLM judges agree with humans ~80%+ when strong (2306.05685) — judging is viable.
- Selective/early-stopping debate keeps the gains and kills most of the cost (2511.11306, 2406.11776,
  2604.09679 HCP-MAD).

**Contested / cautionary:**
- Whether debate beats *self-consistency/ensembling* at all — 2311.17371 says often no; it's just
  hyperparameter-fragile.
- Whether more agents/rounds help — **more rounds before deciding usually hurts** (2502.19130) and
  invites **problem drift** (2502.19559) and **sycophantic collapse** (2509.23055, 2509.05396), which
  can drop a panel *below* single-agent.
- Whether mixing models helps — Self-MoA (2502.00674) and the single-LLM-debate result (2512.23518)
  say a strong solo path can match a mixed panel for far less compute.
- **Judge biases are real and aggregation does not automatically fix them**: self-preference persists
  through ensembles (2604.06996); debate *amplifies* judge bias (2505.19477); shared-confounder errors
  defeat majority vote (2603.00039); judges are agreeableness-biased rubber-stampers (2510.11822).

**Net:** Multi-agent is worth it for AAB **only** if (a) personas are genuinely diverse and strong,
(b) the panel doesn't debate itself into premature/sycophantic consensus, (c) the verdict is a
**synthesis over full rationales**, not a vote, and (d) the synthesizing judge is **debiased** against
style/verbosity/self-preference and forced to register a real dissent (minority veto).

## Wiring into AAB (concrete & central)

1. **Make the orchestrator a trace-level synthesizer, not a vote-counter (MoA aggregator).**
   AAB's Board Verdict should be produced by an aggregation pass that reads each member's *full
   response/rationale* and assembles the best supported answer — explicitly per the aggregation paradox
   (2605.29116) and MoA (2406.04692). Do **not** reduce members to a stance label and majority-vote;
   that throws away the minority chains that carry the correct intermediate steps. This is the single
   highest-leverage change and maps onto Lever 1 (synthesized Board Verdict).

2. **Round 1 = independent answers; reserve debate for genuine disagreement, and cap rounds.**
   The hot-path evidence is consistent: independent first-round responses preserve diversity; **more
   rounds before deciding hurts** (2502.19130), invite **problem drift** on exactly AAB's open-ended
   business questions (2502.19559, 76–89% drift on subjective tasks), and risk **sycophantic consensus
   collapse** that drops below single-agent (2509.23055, 2509.05396). Implement an **iMAD-style gate**
   (2511.11306): only spawn a cross-examination/continue round when members actually diverge or show
   hesitation — otherwise synthesize directly. AAB's existing pre-round clarification gate is the right
   place to add a "do members disagree enough to warrant another round?" check (cheap orchestrator call).

3. **Debias the verdict-judge and enforce a real dissent (minority veto + style-blind synthesis).**
   The synthesizing orchestrator is an LLM-as-judge and inherits its biases. Concretely:
   (a) instruct it to score on substance, explicitly ignoring length/fluency — **style/verbosity is the
   dominant bias, not position** (2604.23178); (b) require it to surface the **strongest dissenting
   view** and apply a **minority-veto** rather than agreeableness rubber-stamping (2510.11822); (c) since
   same-family Claude personas share **correlated blind spots** (2603.00039 CARE; self-preference
   2604.06996), have the verdict pass explicitly name "what the whole panel may be collectively wrong
   about." This serves Levers 2 (honest confidence) and 3 (red-team/pre-mortem) simultaneously.

4. **Engineer persona diversity as a first-class quality lever — diversity, not headcount, is the gain.**
   The strongest pro-multi-agent evidence (2410.12853, 2511.07784, 2603.05293) says benefit scales with
   *genuine* divergence in knowledge/values, and homogeneous panels collapse to voting (and a weak
   persona drags the whole panel, per Self-MoA 2502.00674). AAB should (a) select/compose boards for
   complementary expertise and decision frames, (b) instruct members to anchor on their distinct
   discipline before seeing others, and (c) consider a "Truth Last" ordering (2511.11040) so the most
   rigorous voice is weighted last in synthesis. This is the mechanism behind Lever 6 (real decision
   methods per persona).

5. **Add a dedicated red-team / persuasive-adversary round for high-stakes verdicts (scalable-oversight
   style).** Anthropic's best-paper result (2402.06782): optimizing debaters for *persuasiveness* makes a
   weaker judge MORE accurate. Add an opt-in round where one member is tasked to argue the strongest case
   *against* the emerging verdict (RedDebate 2506.11083 shows automated red-team debate reduces unsafe
   outputs). Feed that adversary's case into the synthesizer so the Board Verdict has to survive its
   own best counter-argument — directly Lever 3, and it doubles as drift/sycophancy insurance.

## Sources (arXiv IDs + URLs)

- Du et al., Multiagent Debate — 2305.14325 — https://arxiv.org/abs/2305.14325
- Liang et al., Divergent Thinking via MAD — 2305.19118 — https://arxiv.org/abs/2305.19118
- Zhuge et al., Mindstorms / Society of Minds — 2305.17066 — https://arxiv.org/abs/2305.17066
- Hegazy, Diversity of Thought in MAD — 2410.12853 — https://arxiv.org/abs/2410.12853
- Wu, Li, Li, Can LLM Agents Really Debate? — 2511.07784 — https://arxiv.org/abs/2511.07784
- Zhang et al., Key Decision-Makers in MAD ("Truth Last") — 2511.11040 — https://arxiv.org/abs/2511.11040
- Kaesberg/Becker et al., Voting or Consensus? — 2502.19130 — https://arxiv.org/abs/2502.19130
- Wang et al., Mixture-of-Agents — 2406.04692 — https://arxiv.org/abs/2406.04692
- Fadnavis et al., Trace-Level Synthesis in MoA (aggregation paradox) — 2605.29116 — https://arxiv.org/abs/2605.29116
- Cemri/Pan/Yang et al., Why Do Multi-Agent LLM Systems Fail? (MAST) — 2503.13657 — https://arxiv.org/abs/2503.13657
- Smit et al., Should we be going MAD? — 2311.17371 — https://arxiv.org/abs/2311.17371
- Wynn/Satija/Hadfield, Talk Isn't Always Cheap — 2509.05396 — https://arxiv.org/abs/2509.05396
- Yao et al., Sycophancy in MAD — 2509.23055 — https://arxiv.org/abs/2509.23055
- Becker et al., Problem Drift in MAD — 2502.19559 — https://arxiv.org/abs/2502.19559
- Li/Lin/Xia/Jin, Rethinking MoA / Self-MoA — 2502.00674 — https://arxiv.org/abs/2502.00674
- Kim & Torr, Single LLM Debate / MoLaCE — 2512.23518 — https://arxiv.org/abs/2512.23518
- Fan/Yoon/Ji, iMAD (selective debate) — 2511.11306 — https://arxiv.org/abs/2511.11306
- Liu et al., GroupDebate (efficiency) — 2409.14051 — https://arxiv.org/abs/2409.14051
- Li et al., Sparse Communication Topology in MAD — 2406.11776 — https://arxiv.org/abs/2406.11776
- Liu et al., HCP-MAD (consensus-progressive efficiency) — 2604.09679 — https://arxiv.org/abs/2604.09679
- Zheng et al., MT-Bench & Chatbot Arena (LLM-as-judge) — 2306.05685 — https://arxiv.org/abs/2306.05685
- Wataoka et al., Self-Preference Bias — 2410.21819 — https://arxiv.org/abs/2410.21819
- Pombal/Rei/Martins, Self-Preference in rubric eval — 2604.06996 — https://arxiv.org/abs/2604.06996
- Ma et al., Judging with Many Minds (bias amplification in multi-agent judge) — 2505.19477 — https://arxiv.org/abs/2505.19477
- Jain et al., Beyond Consensus / Agreeableness Bias (minority veto) — 2510.11822 — https://arxiv.org/abs/2510.11822
- Zhao et al., CARE (confounder-aware aggregation) — 2603.00039 — https://arxiv.org/abs/2603.00039
- Soumik, Bias-Mitigation Strategies survey — 2604.23178 — https://arxiv.org/abs/2604.23178
- Verga et al. (Cohere), Replacing Judges with Juries / PoLL — 2404.18796 — https://arxiv.org/abs/2404.18796
- Khan et al. (Anthropic), Debating with More Persuasive LLMs — 2402.06782 — https://arxiv.org/abs/2402.06782
- Kenton et al. (DeepMind), Scalable oversight with weak LLMs judging strong — NeurIPS 2024 — https://proceedings.neurips.cc/paper_files/paper/2024/file/899511e37a8e01e1bd6f6f1d377cc250-Paper-Conference.pdf
- Young, Knowledge Divergence and the Value of Debate — 2603.05293 — https://arxiv.org/abs/2603.05293
- Chan et al., ChatEval (multi-agent referee) — 2308.07201 — https://arxiv.org/abs/2308.07201
- Hong et al., MetaGPT — 2308.00352 — https://arxiv.org/abs/2308.00352
- Asad et al., RedDebate (automated red-team debate) — 2506.11083 — https://arxiv.org/abs/2506.11083
- Becker et al., Misinformation Propagation in Benign MAS — 2606.16710 — https://arxiv.org/abs/2606.16710
