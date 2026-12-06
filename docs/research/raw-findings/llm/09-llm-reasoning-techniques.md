# 09 — Single-Model & Test-Time LLM Reasoning Techniques (evidence + failure modes)

Research subagent #9 of the AAB decision-intelligence sweep. Sibling angles:
#10 multi-agent/debate, #11 calibration, #13 prompt-engineering craft. This file
stays on **single-model, test-time reasoning**: what improves the *quality of one
model's reasoning at inference*, the reported gains, the cost, and — critically —
when each technique **fails or backfires**, because AAB is 100% LLM calls (members
+ orchestrator + verdict synthesis), so every technique here maps to a prompt or
a sampling/aggregation policy we control.

## Angle & methods

- arXiv as primary source: 8 targeted queries (~270 abstracts pulled) via
  `arxiv_query.py`, digests in `../arxiv/results/09*.md`.
- Web (WebSearch) to pin foundational arXiv IDs and the two pivotal
  "when CoT helps / hurts" papers.
- Cross-read against AAB's actual hot path (`src/core/discussion/orchestrator.ts`,
  `conversation-flow.ts`, `run-member.ts`) so wiring recs are concrete.

Headline framing: **the field has moved from "always add CoT" to "spend test-time
compute deliberately, and verify rather than self-critique."** The single most
load-bearing finding for AAB is that *naive self-correction often does nothing or
hurts*, while *sampling-multiple + aggregate* (self-consistency) and
*verification against external evidence* (CoVe / step-level verifiers) reliably
help. That dictates which levers we pull.

## Key techniques

Each: mechanism · arXiv ID + year · reported benefit · cost · failure mode.

### Decomposition / single-pass prompting

- **Chain-of-Thought (CoT)** — elicit step-by-step rationale before the answer.
  `2201.11903` (2022). Large gains on multi-step arithmetic/symbolic (e.g.
  PaLM GSM8K 18→57%). Cost: more output tokens. **Failure:** gains are
  *task-localized* — see meta-analysis below; can hurt on tasks where verbalizing
  hurts humans (`2410.21333`).
- **Zero-shot CoT ("Let's think step by step")** — trigger phrase, no exemplars.
  `2205.11916` (2022). Cheap, broad. **Failure:** brittle to phrasing; weaker than
  few-shot CoT; can inject error on simple tasks.
- **Self-Consistency** — sample K diverse CoT paths, majority-vote the answer.
  `2203.11171` (2022). +17.9% GSM8K, +11 SVAMP, +12.2 AQuA, +6.4 StrategyQA over
  greedy CoT. Cost: K× tokens (the canonical compute/accuracy knob). **Failure:**
  only works when answers are *extractable & comparable*; degenerates on open-ended
  generation; pure majority can be confidently-wrong if the model has a systematic
  bias. Modern variants cut cost: **prefix-consistency** (`2605.07654`) hits the MV
  plateau at up to 21× fewer tokens; **MARS** (`2606.12935`) stops early, saving
  25–47%; **DeepConf** confidence-weighting filters weak traces.
- **Least-to-Most** — explicitly decompose into ordered subproblems, solve in
  sequence feeding answers forward. `2205.10625` (2022). Strong on compositional
  generalization (SCAN 99%+). **Failure:** decomposition itself can be wrong →
  error propagates; overhead on simple questions.
- **Plan-and-Solve** — "make a plan, then execute it" zero-shot. `2305.04091`
  (2023). Beats zero-shot CoT on multi-step. **Failure:** the plan can be vacuous;
  marginal vs few-shot CoT.
- **Step-Back Prompting** — first ask a higher-level/principle question, then
  reason from the abstraction. `2310.06117` (2023, DeepMind). Gains on physics/
  knowledge QA by retrieving the right principle first. **Failure:** the
  abstraction step can mis-frame; little help when no clean governing principle.
- **Analogical Prompting (LLMs as Analogical Reasoners)** — model self-generates
  relevant exemplars/knowledge before solving, no hand-written few-shot.
  `2310.01714` (2023, DeepMind). Beats 0-shot & few-shot CoT on GSM8K/MATH/codeforces.
  **Failure:** self-generated exemplars can be irrelevant or wrong; larger models
  benefit more.
- **Self-Discover** — model composes a task-specific reasoning *structure* from
  atomic modules ("critical thinking", "step by step", "break down"). `2402.03620`
  (2024, Google). +up to 32% over CoT on BBH/T4D/MATH; 10–40× less inference than
  self-consistency. **Failure:** structure-selection overhead; benefit concentrated
  on hard reasoning, not retrieval/creative tasks.

### Search over thoughts (deliberate, multi-branch)

- **Tree-of-Thoughts (ToT)** — generate multiple thought branches, *evaluate*
  states, search (BFS/DFS) with backtracking. `2305.10601` (2023). Game-of-24:
  4%→74% over CoT. Cost: **very high** — many model calls per problem (10–100×).
  **Failure:** cost/benefit collapses outside puzzle-like tasks with a clear state
  evaluator; high-temperature branching often fails to produce *real* diversity
  (`2602.14265` STATe); needs a good value/heuristic to be worth it.
- **Graph-of-Thoughts (GoT)** — thoughts as a graph; aggregate/merge/refine
  branches, not just a tree. `2308.09687` (2023). Better quality/cost than ToT on
  tasks where partial solutions can be *merged* (sorting, set ops). **Failure:**
  engineering-heavy; gains narrow; same evaluator dependence as ToT.
- **Skeleton-of-Thought** — generate a skeleton of points, then expand them in
  parallel. `2307.15337` (2023). Primary win is **latency** (~2× faster), modest
  quality. **Failure:** parallel expansion loses cross-point coherence; not a
  reasoning-quality technique per se.

### Acting / iterating / self-correction

- **ReAct** — interleave reasoning traces with tool *actions* (search/lookup).
  `2210.03629` (2022). Reduces hallucination vs CoT-only by grounding in retrieved
  facts; strong on HotpotQA/ALFWorld. **Failure:** error cascades if a tool call
  returns junk; loops; needs reliable tools.
- **Reflexion** — agent verbally reflects on a failed trajectory and stores the
  reflection as memory for the next attempt. `2303.11366` (2023). Big lifts on
  agentic benchmarks with a *real* success signal (HumanEval 91% pass@1).
  **Failure (important for AAB):** **memory confabulation** — reflections can be
  confidently *wrong* and get re-applied across trials, reinforcing false beliefs
  (`2605.29463`, "Honest Lying"; RRR metric; 0/121 reflections mentioned the right
  target in some envs). Reflexion only helps with a *grounded* feedback signal.
- **Self-Refine** — same model generates output → critiques it → revises,
  iteratively, no training. `2303.17651` (2023). ~+20% absolute pref across 7
  tasks (in the paper's setup). **Failure (heavily contested):** later systematic
  studies find refinement mostly shifts style/fluency, not correctness, and
  projects output toward the refiner's own distribution rather than fixing errors
  (`2605.13368`); unstructured critique helps *inconsistently* (`2605.09730`
  RubricRefine: real-execution-feedback refine only 0.75 vs 0.65 baseline).
- **Chain-of-Verification (CoVe)** — draft → generate independent verification
  questions → answer them separately → revise to remove unsupported claims.
  `2309.11495` (2023). Reduces factual hallucination on list/QA/bio tasks.
  **Failure:** verification questions inherit the same blind spots; needs the
  verify-answers to be done *without* the draft in context to avoid self-confirmation.
- **Deductive Verification / Natural Program** — decompose verification into
  step-level checks each seeing only its premises. `2306.03872` (2023, NeurIPS).
  Improves rigor + answer correctness. **Failure:** verifying a whole chain at
  once doesn't work even for strong models — must be decomposed.

### Trained deliberate reasoning (o1/R1-style)

- **DeepSeek-R1** — RL (GRPO) on verifiable rewards elicits long CoT with
  backtracking/self-checking *as a learned habit*. `2501.12948` (2025). Frontier
  math/code via test-time "thinking." Relevant to AAB because Claude's extended
  thinking is the same family — **we get this capability by model choice + thinking
  budget, not prompting tricks.** **Failure:** overthinking (redundant tokens,
  accuracy *drops* on easy items — `2606.10403` KCSAT anti-scaling/overthinking),
  "reasoning tax" on safety alignment (`2504.08813`), and the "Aha moment" is
  largely illusory — mid-trace strategy shifts are rare and seldom improve accuracy
  (`2601.00514` Illusion of Insight; `2603.15500`).

### Test-time compute scaling (the meta-lever)

- **Inference scaling laws** — accuracy rises with test-time compute (more samples,
  longer thinking, verifier reranking). Survey/framing: `2606.08231`,
  `2606.06915` (ThinkBooster). **`2606.17930` (How Inference Compute Shapes
  Evaluation)** is the practical one: larger token budgets + repeated attempts
  substantially lift frontier-model scores; *fixed-budget eval understates
  capability.* **Failure:** diminishing returns; parallel sampling redundancy
  (`2606.17209` — diversify the *first* step or rollouts overlap); cost.

## Proven vs contested

**Proven / robust**
- **CoT helps mainly on math & symbolic reasoning.** `2409.12183` ("To CoT or not
  to CoT", meta-analysis of 100+ papers, 20 datasets, 14 models): on MMLU, CoT ≈
  direct answer *unless the response contains an `=` sign*. Implication for AAB:
  business-judgment prose is mostly **not** the regime where free-form CoT buys
  accuracy — it buys *legibility and structure*, which is still valuable for a
  human-facing advisory product, but we shouldn't expect CoT alone to make verdicts
  more *correct*.
- **Self-consistency (sample-and-aggregate) reliably improves** answer accuracy
  *and* yields a free confidence signal (vote share / agreement). This is the
  best-evidenced single-model technique and the cleanest fit for AAB confidence.
- **Verification beats self-critique.** Step-level / external / program-based
  verification (`2306.03872`, CoVe, ProgCo `2501.01264`) consistently helps;
  unstructured "now critique yourself" is the weak version.

**Contested / failure-prone**
- **Intrinsic self-correction.** `2310.01798` ("LLMs Cannot Self-Correct Reasoning
  Yet", ICLR 2024): without external feedback or an oracle, self-correction often
  *degrades* performance — the model has no reliable internal "this is wrong"
  signal. Corroborated by the **Self-Correction Blind Spot** (`2507.02778`): models
  fix others' errors but not their own (avg 64.5% blind-spot rate) — though a
  trivial "Wait" cue recovers a lot. And `2512.02389`: synthetic-error-injection
  training fails to elicit it; even when the model "catches" the error it parrots
  the original. **Takeaway: don't ship a naive self-refine loop expecting accuracy
  gains.** Make correction *external* (a different role/persona/agent, or grounded
  feedback) — which is exactly AAB's multi-member + orchestrator structure.
- **CoT faithfulness.** The stated rationale is *not* guaranteed to be the model's
  real process (`2307.13702` Lanham et al.; larger models can be *less* faithful;
  `2402.14897`). Newer nuance (`2512.23032`): "unfaithful" is often just lossy
  compression / tight token budgets, and bigger inference budgets raise hint
  verbalization up to 90%. **Takeaway for AAB:** treat a member's written reasoning
  as a *useful artifact for the user*, not as proof of correctness — and never let
  the Verdict claim confidence *because* the reasoning "looks thorough."
- **ToT/GoT cost/benefit.** Real gains on puzzle/search tasks with a state
  evaluator; for open business deliberation the call-count blow-up rarely pays off,
  and temperature-driven "diversity" is often shallow. AAB's *personas* already
  supply structured diversity more cheaply than ToT branching.

## Wiring into AAB

Concrete mapping to the 6 levers and the three surfaces (member reasoning,
orchestrator, Verdict synthesis). Ordered by leverage.

1. **Self-consistency → honest confidence (levers 1, 2).** This is the highest-ROI
   change. For the *orchestrator's* consensus/decision and especially the **Board
   Verdict synthesis**, sample the synthesis call K times (K≈3–5, gated by
   `--max-budget-usd`) at moderate temperature and report **agreement** as the
   confidence number, not a model self-rating. Vote share / variance across runs is
   an *empirically grounded* calibration signal (`2203.11171`; CoT-decoding
   `2402.10200` shows answer-consistency correlates with correctness). Cheaper
   variants if cost bites: prefix-consistency / DeepConf-style early stop
   (`2605.07654`, `2606.12935`). This directly fixes the "confidence is just vibes"
   problem #11 also flags.

2. **CoVe / step-verification → fact-grounding the Verdict (levers 1, 6).** Before
   emitting the synthesized brief, run a Chain-of-Verification pass: extract the
   load-bearing factual/quantitative claims, generate verification questions, and
   answer them in a *separate* call (no draft in context) — members already have
   `WebSearch/WebFetch/Read`, so this can ground against the **knowledge wiki** and
   web. `2309.11495` + `2306.03872`. This is the right home for quantification
   (lever 5): force claims like "$50k pivot" to be re-derived/verified rather than
   asserted. Pairs with AAB's existing strict-JSON contract — add a `verifiedClaims`
   / `unverifiedClaims` field.

3. **Externalize correction instead of self-refine (lever 3 red-team/pre-mortem).**
   Do **not** add a single-model self-refine loop to members — evidence says it
   won't improve correctness and risks Reflexion-style memory confabulation
   (`2310.01798`, `2605.29463`, `2605.13368`). Instead realize "self-correction" as
   a **dedicated red-team / pre-mortem persona** (a board member or an orchestrator
   sub-call) whose only job is to attack the emerging verdict — a *different role*
   critiquing *different output* is the configuration that actually works
   (Self-Correction Blind Spot: models fix others' errors fine). Cheap booster:
   the "Wait"/devil's-advocate trigger (`2507.02778`) before finalizing.

4. **Right-size reasoning per call; don't over-CoT (levers 2, 6).** Per
   `2409.12183`, free-form CoT mainly helps math/symbolic — so (a) keep CoT/extended
   thinking ON for the orchestrator's consensus math and any quantitative member
   reasoning, but (b) for narrative judgment, prefer **structured** reasoning
   (Self-Discover-style: pick a decision method — pre-mortem, base-rate, expected-
   value, 2nd-order effects — `2402.03620`) over generic "think step by step." This
   is lever 6 ("real decision methods in persona reasoning"): give each persona a
   small menu of named reasoning structures to compose, rather than open CoT.
   Watch overthinking on easy questions (`2606.10403`) — gate thinking depth by an
   orchestrator-estimated difficulty.

5. **Test-time compute as an explicit, budgeted dial (levers 1, 4).** Treat #1–#2
   as a knob: easy/low-stakes question → 1 sample, no CoVe; high-stakes →
   K-sample + CoVe + red-team. `2606.17930` shows fixed small budgets understate
   capability; AAB should let users (or the orchestrator) spend more compute on the
   decisions that matter, and *log the spend* — which also feeds "closing the loop"
   (lever 4): record confidence + verification status at decision time so later
   review can check calibration.

## Sources (arXiv IDs + URLs)

Foundational techniques
- CoT — 2201.11903 — https://arxiv.org/abs/2201.11903
- Zero-shot CoT — 2205.11916 — https://arxiv.org/abs/2205.11916
- Self-Consistency — 2203.11171 — https://arxiv.org/abs/2203.11171
- Least-to-Most — 2205.10625 — https://arxiv.org/abs/2205.10625
- Plan-and-Solve — 2305.04091 — https://arxiv.org/abs/2305.04091
- Step-Back — 2310.06117 — https://arxiv.org/abs/2310.06117
- Analogical Prompting — 2310.01714 — https://arxiv.org/abs/2310.01714
- Self-Discover — 2402.03620 — https://arxiv.org/abs/2402.03620
- Tree-of-Thoughts — 2305.10601 — https://arxiv.org/abs/2305.10601
- Graph-of-Thoughts — 2308.09687 — https://arxiv.org/abs/2308.09687
- Skeleton-of-Thought — 2307.15337 — https://arxiv.org/abs/2307.15337
- ReAct — 2210.03629 — https://arxiv.org/abs/2210.03629
- Reflexion — 2303.11366 — https://arxiv.org/abs/2303.11366
- Self-Refine — 2303.17651 — https://arxiv.org/abs/2303.17651
- Chain-of-Verification (CoVe) — 2309.11495 — https://arxiv.org/abs/2309.11495
- Deductive Verification / Natural Program — 2306.03872 — https://arxiv.org/abs/2306.03872
- ProgCo (program-driven self-correction) — 2501.01264 — https://arxiv.org/abs/2501.01264

Trained deliberate reasoning / test-time scaling
- DeepSeek-R1 — 2501.12948 — https://arxiv.org/abs/2501.12948
- How Inference Compute Shapes Evaluation — 2606.17930 — https://arxiv.org/abs/2606.17930
- TTS survey (multimodal) — 2606.08231 — https://arxiv.org/abs/2606.08231
- ThinkBooster (unified TTS) — 2606.06915 — https://arxiv.org/abs/2606.06915
- Prefix Consistency (cheap SC) — 2605.07654 — https://arxiv.org/abs/2605.07654
- MARS (early-stop SC) — 2606.12935 — https://arxiv.org/abs/2606.12935
- Diverse Query Init (parallel redundancy) — 2606.17209 — https://arxiv.org/abs/2606.17209
- Overthinking/anti-scaling (KCSAT) — 2606.10403 — https://arxiv.org/abs/2606.10403

When CoT helps / hurts & faithfulness
- To CoT or not to CoT (meta-analysis) — 2409.12183 — https://arxiv.org/abs/2409.12183
- Mind Your Step (CoT can hurt) — 2410.21333 — https://arxiv.org/abs/2410.21333
- Measuring Faithfulness in CoT — 2307.13702 — https://arxiv.org/abs/2307.13702
- CoT Unfaithfulness as Disguised Accuracy — 2402.14897 — https://arxiv.org/abs/2402.14897
- CoT Can Be Faithful w/o Hint Verbalization — 2512.23032 — https://arxiv.org/abs/2512.23032
- Faithful CoT (symbolic solver) — 2301.13379 — https://arxiv.org/abs/2301.13379
- CoT-decoding (no prompting) — 2402.10200 — https://arxiv.org/abs/2402.10200

Self-correction limits (the load-bearing caveats)
- LLMs Cannot Self-Correct Reasoning Yet — 2310.01798 — https://arxiv.org/abs/2310.01798
- Self-Correction Blind Spot — 2507.02778 — https://arxiv.org/abs/2507.02778
- Honest Lying / memory confabulation in Reflexion — 2605.29463 — https://arxiv.org/abs/2605.29463
- Synthetic Error Injection Fails — 2512.02389 — https://arxiv.org/abs/2512.02389
- What Does LLM Refinement Actually Improve — 2605.13368 — https://arxiv.org/abs/2605.13368
- RubricRefine (pre-execution verification) — 2605.09730 — https://arxiv.org/abs/2605.09730
- CorrectBench — 2510.16062 — https://arxiv.org/abs/2510.16062
- Illusion of Insight (Aha moments) — 2601.00514 — https://arxiv.org/abs/2601.00514
- Reasoning Tax (safety) — 2504.08813 — https://arxiv.org/abs/2504.08813
- Prover-Verifier Deliberation (selective prediction) — 2605.25133 — https://arxiv.org/abs/2605.25133
