# R4 — Multi-Agent Systems Built From Reasoning Models vs One Deep-Thinker

_Follow-up sweep R4. Re-testing C1/C3/C6 against 2024–2026 work on multi-agent systems made of **frontier reasoning models** (o1/o3, DeepSeek-R1, Claude Opus thinking, Gemini 2.5). Scope: does multi-agent debate/collaboration still underperform when agents are strong reasoners, and what wins per dollar — more agents or more thinking in one agent?_

Target conclusions under test:
- **C1** Independence-before-aggregation beats interactive deliberation.
- **C3** Vanilla multi-agent debate often underperforms majority vote / a single agent.
- **C6** Diversity must be engineered (homogeneous panels add little).

---

## Verdict

- **C1 — CONFIRM (strengthened).** With reasoning models the cleanest gains still come from *independent generation then aggregate* (sampling-and-voting, verifier/critic selection over an independent proposal pool), not from chatty turn-by-turn deliberation. Cognition's "Don't Build Multi-Agents" and MAST (2503.13657) explain *why* interactive deliberation degrades: actions carry implicit decisions, and parallel agents acting on conflicting assumptions compound errors. Independence + a single synthesis/selection step dodges that failure class.
- **C3 — CONFIRM, but REFINE the framing.** The honest 2026 framing isn't "debate loses to a single agent" — it's "debate loses **once you equalize test-time compute**." Under matched thinking-token budgets a single reasoning agent matches or beats MAS on reasoning tasks (2604.02460, Tran & Kiela; 2505.22960; BenchAgent 2606.05670). Multi-agent debate's apparent wins in the older literature were largely *unaccounted compute*. Debate helps narrowly: harder problems, weaker base models, and genuinely heterogeneous pools.
- **C6 — CONFIRM (strengthened).** Homogeneous reasoning panels show diminishing/negative returns from coordination overhead (SIMAS 2606.00655); genuine *model* heterogeneity + agreement-based control is what makes debate pay (ARMOR-MAD 2606.13197, ModelSwitch 2504.00762). Same-persona-same-model panels are the weakest design.

Net: the *independence-first, engineered-diversity, compute-aware* story gets **stronger**, not weaker, with reasoning models. The one real counter-current is Anthropic's research-agent result (multi-agent wins) — but that's a **breadth/parallel-context** regime, not deliberation, and it explicitly wins by spending ~15× the tokens.

---

## New evidence (reasoning-model era)

**The decisive compute-normalization papers (the core of C3):**

- **2604.02460v2 — "Single-Agent LLMs Outperform Multi-Agent Systems on Multi-Hop Reasoning Under Equal Thinking Token Budgets"** (Tran & Kiela, Apr 2026). Information-theoretic argument from the Data Processing Inequality: under a fixed reasoning-token budget with good context utilization, a single agent is *more information-efficient*. Empirically across Qwen3, DeepSeek-R1-Distill-Llama, Gemini 2.5, SAS matches or beats MAS on multi-hop reasoning at matched tokens. Finds API budget-control artifacts (esp. Gemini 2.5) that **inflate** apparent MAS gains. This is the single most load-bearing paper for AAB.
- **2505.22960v2 — "Revisiting Multi-Agent Debate as Test-Time Scaling"** (Yang et al.). Treats MAD as a test-time-compute knob and compares to strong self-agent scaling. Math reasoning: MAD offers *limited* advantage over self-agent scaling; helps more with higher difficulty + lower model capability; **agent diversity shows little benefit on math**. Safety tasks: collaborative refinement can *increase* vulnerability unless diverse configs are used.
- **2606.05670v1 — BenchAgent, "Do More Agents Help?"** (Jun 2026). Normalizes loader, tool access, answer contract, usage accounting across single-agent / fixed-MAS / evolving-MAS (GPT-4.1, 10 benchmarks). Result: **at most 1 of 6 MAS beats the matched single-agent anchor**; the other five trail by 2.56–11.29 pts at worse cost. (Caveat for AAB: a Claude-Code-style *runtime agentic* workflow does win big on GAIA — but that's tool-use orchestration, not panel debate.)

**Sampling-and-voting / "more agents" vs deep reasoning:**

- **2504.00762v4 — ModelSwitch, "Do We Truly Need So Many Samples?"**. Multi-LLM repeated-sampling-then-voting, switching models by consistency, **beats self-consistency AND SOTA multi-agent debate at lower cost**. Confirms independence-then-vote > deliberation, and that a *few* diverse models suffice — direct support for C1 + C6.
- **2605.14163v1 — "Agentic Systems as Boosting Weak Reasoning Models"** (Poggio/Galanti group). Verifier-backed committee search. On SWE-bench Verified, a single GPT-5.4-nano proposal solves 67.0%; **same nano model with critic–comparator orchestration over k=8 independent proposals reaches 76.4%, matching standalone Gemini 3 Pro and Claude Opus 4.5 Thinking**, approaching the 79.0% oracle best-of-8. Key insight: gains come from *coverage in an independent proposal pool* + good *selection*, not from chat. "More agents help" only when a local soundness signal (tests/exec/proof) exists to pick the winner. Critically: remaining failures are shared blind spots — selection can't fix low coverage. (Direct C1 confirmation: independence creates the value; aggregation harvests it.)
- **2502.20379 — Multi-Agent Verification (BoN-MAV)**: scaling the number of *verifiers* (not debaters) over independent samples beats self-consistency — again, independence + aggregation, not deliberation.

**Scaling / diversity / overhead (C6):**

- **2606.00655v1 — "Scaling Behavior of Single-LLM-Driven MAS" (SIMAS)**. Homogeneous panels: performance is **non-monotonic in agent count — diminishing returns** from a synergy-vs-coordination-overhead tradeoff. Degradation is coordination overhead, not just long-context failure. Needs a sufficiently capable base model and task-dependent optimal count. → more same-model agents ≠ better.
- **2606.13197v1 — ARMOR-MAD**: training-free heterogeneous debate as *conditional computation* — Round-0 independent answers, route to debate only if they disagree, early-stop on convergence, down-weight outliers. Beats fixed-round debate; **"genuine model heterogeneity and agreement-based control are both important."** This is essentially the engineered-diversity + gated-deliberation recipe AAB already approximates.
- **2603.11781v1 — DCI ("From Debate to Deliberation")**: structured deliberation beats unstructured debate on non-routine/hidden-profile tasks (+0.95), produces minority reports — **but costs ~62× single-agent tokens, and a single agent still wins on overall quality.** "The contribution is not that more agents are better, but that consequential decisions benefit from deliberative *structure* when process accountability justifies the cost." (Directly relevant to AAB's value prop: structure/auditability, not raw accuracy.)
- **2605.09618v1 — "Debate-Safe but Not Debate-Useful"**: vote entropy predicts where debate is *safe*, not where it's *needed*; 66% of debate-helpful cases occur when voting is unanimous-but-wrong. Routing headroom exists but is hard to recover cheaply.

**Conformity / sycophancy persist in reasoning models:**

- **2506.21561 — "Reasoning Isn't Enough: Truth-Bias and Sycophancy"** and the SYCON / multi-turn-sycophancy line (2505.23840): sycophancy and truth-bias persist in o4-mini, R1, GPT-4.1. **Reasoning capability does NOT eliminate conformity** — it can default to priors/hints without external regulation. → In a deliberation loop, reasoning agents *still* anchor to and amplify a confident peer (corroborated by 2606.16710, misinformation persists/propagates through multi-agent debate; consensus can be more stable than voting under peer pressure, but errors retained). This is the mechanistic case for keeping Round 1 **independent**.

**Practitioner critiques (named in brief):**

- **Cognition, "Don't Build Multi-Agents"** (Walden Yan). Two principles: (1) *share context and full agent traces, not just messages*; (2) *actions carry implicit decisions, and conflicting decisions carry bad results*. Default to single-threaded linear agents; parallel subagents make conflicting assumptions. Pro-independence-OR-full-context, anti-chatty-parallel-deliberation.
- **MAST (2503.13657, NeurIPS 2025 D&B)** — taxonomy of 14 failure modes from 1600+ traces across 7 MAS frameworks, 3 clusters: system-design, inter-agent misalignment, task-verification. Empirical backbone for "vanilla MAS is fragile."
- **Counterpoint — Anthropic, "How we built our multi-agent research system."** Multi-agent (Opus 4 lead + Sonnet 4 subagents) beat single-agent Opus 4 by **90.2%** on internal research eval — but token usage alone explains **80% of the variance**, and the system uses **~15× the tokens**. Wins are concentrated in **breadth-first, parallelizable** tasks (independent subagents with separate context windows), *not* turn-by-turn debate. This is "independence + parallel context capacity," which is consistent with C1, not a refutation.

---

## The key tradeoff: panel-of-agents vs one deep-thinker

What the evidence converges on, expressed as AAB economics:

1. **Per dollar on a *single hard question* with a verifiable answer:** one strong reasoning agent with a large thinking budget wins, OR independent sampling-then-select wins — but **interactive multi-agent debate loses at matched compute** (2604.02460, 2606.05670, 2505.22960). If you have $X of compute, spend it on (a) deeper thinking in one agent, or (b) k independent samples + a good selector — not on agents talking to each other.
2. **Independence is where the value is created; aggregation harvests it.** 2605.14163 makes this crisp: the correct answer is usually already *somewhere* in an independent proposal pool; the bottleneck is selection, and chat doesn't improve coverage. Debate mostly re-shuffles the pool while burning tokens and risking conformity contagion.
3. **Multi-agent genuinely wins in two regimes — neither is "debate":**
   - **Breadth/parallelism**: many independent sub-questions, separate context windows (Anthropic research agent, DeLM 2606.10662, decentralized shared-context MAS). Value = context capacity + parallel coverage, accepting ~15× tokens.
   - **Heterogeneous + verifier-gated**: different *models* + a soundness signal to select (ModelSwitch, BoN-MAV, ARMOR-MAD). Value = complementary blind spots.
4. **Structure/auditability is a separate axis from accuracy.** DCI: deliberative structure produces minority reports, residual objections, reopen conditions — *worth 62× tokens only when accountability matters, not for raw accuracy*. This is exactly AAB's actual product claim.
5. **Diminishing returns are real and quantified** (SIMAS): adding more *same-model* members past a small count hurts via coordination overhead.

---

## What changed vs pre-reasoning

| Pre-reasoning sweep (C1/C3/C6) | With reasoning models |
|---|---|
| Debate often underperforms majority vote | Still true — and now the mechanism is named: it was **unaccounted compute**; equalize tokens and single-agent matches/beats MAS |
| Independence-before-aggregation beats deliberation | **Strengthened**: sampling-then-select / verifier-backed committees are SOTA; coverage lives in independent pools |
| Diversity must be engineered | **Strengthened**: homogeneous panels show diminishing returns (SIMAS); *model* heterogeneity + agreement-gating is what pays |
| Conformity/anchoring degrade naive debate | **Persists in o4-mini/R1/GPT-4.1**; reasoning ≠ immunity; misinformation still propagates through debate |
| (new) "More agents helps" | Reframed: more *independent samples* + selection helps; more *talking agents* doesn't; more *parallel breadth* agents helps if you accept 15× cost |

Nothing in the reasoning-model literature refutes C1/C3/C6. The new wrinkle is a legitimate pro-MAS lane (breadth-first parallel research with separate contexts) that AAB does not currently occupy.

---

## Updated AAB wiring

**Does AAB's multi-member panel still make sense vs one Opus-with-big-thinking?**
Yes — but be honest about *why*. On pure decision-accuracy-per-dollar for a single business question, one Opus with a large thinking budget is competitive with or cheaper than a panel that deliberates. AAB's defensible value is **not** "N agents are more accurate than one," it's:
- **Engineered diversity / hidden-profile integration** — distinct personas surface considerations a single chain anchors past. This is the C6 lane, and it only pays if members are *genuinely* differentiated (different mandates/personas; ideally this maps to ModelSwitch-style heterogeneity). Same-persona panels are the weakest design (SIMAS, 2505.22960).
- **Auditability/structure** — the minority report, the per-member rationale, the orchestrator's recorded decision. DCI shows this is the legitimate reason to pay the multi-agent premium; AAB's whole UX is built on it.

**Is independent Round 1 still needed?** **Yes — more than ever.** Round 1 in `conversation-flow.ts` runs one `runMember` per active member with **no cross-talk**, then a single orchestrator pass. That is exactly the independence-before-aggregation pattern the reasoning-model evidence endorses: it maximizes proposal-pool coverage and avoids the conformity/anchoring contagion that 2506.21561 + 2606.16710 show reasoning models still suffer in deliberation. Do **not** let members see each other's Round-1 outputs before producing their own.

**Concrete recommendations:**
1. **Keep Round 1 strictly independent.** Reaffirm the invariant. This is the highest-value architectural choice and it's already correct.
2. **Treat later rounds as *conditional* computation, not default deliberation.** ARMOR-MAD's recipe maps cleanly onto AAB: only spawn a follow-up round when Round-1 members *disagree* (route on agreement), early-stop on convergence, down-weight outlier members in the orchestrator synthesis. AAB's pre-round clarification gate is a good hook to extend with an *agreement gate*.
3. **Lean into engineered diversity, not member count.** SIMAS says more same-flavor members = coordination overhead, not accuracy. Prefer 3–5 sharply differentiated personas over many similar ones. If feasible later, heterogeneity across *models* (not just personas) is what the strongest results (ModelSwitch) exploit.
4. **Frame value as structure + diversity + auditability, not raw accuracy-per-dollar.** For a user who just wants the best single answer cheaply, document that "one Opus with extended thinking" is a valid mode; reserve the panel for consequential, multi-stakeholder decisions where minority reports matter (DCI).
5. **Don't add chatty inter-member debate loops.** At matched compute they don't beat independent generation + good synthesis, and they invite conformity contagion. The orchestrator-as-synthesizer over independent members is the right shape — keep it.

---

## Sources

arXiv (read in full from R4 pulls):
- 2604.02460v2 — Single-Agent LLMs Outperform MAS Under Equal Thinking Token Budgets (Tran, Kiela)
- 2505.22960v2 — Revisiting Multi-Agent Debate as Test-Time Scaling
- 2606.05670v1 — BenchAgent: Do More Agents Help? (Controlled, Protocol-Aligned)
- 2504.00762v4 — ModelSwitch: Do We Truly Need So Many Samples?
- 2605.14163v1 — Agentic Systems as Boosting Weak Reasoning Models
- 2502.20379v1 — Multi-Agent Verification (BoN-MAV)
- 2606.00655v1 — Scaling Behavior of Single-LLM-Driven MAS (SIMAS)
- 2606.13197v1 — ARMOR-MAD: Adaptive Routing for Heterogeneous MAD
- 2603.11781v1 — From Debate to Deliberation (DCI), ~62× cost finding
- 2605.09618v1 — Debate-Safe but Not Debate-Useful (matched-ceiling)
- 2606.16710v1 — Misinformation Propagation in Benign Multi-Agent Systems
- 2606.10662v1 — Decentralized MAS with Shared Context (DeLM)
- 2503.13657 — MAST: Why Do Multi-Agent LLM Systems Fail? (NeurIPS 2025)
- 2506.21561 — Reasoning Isn't Enough: Truth-Bias and Sycophancy
- 2505.23840 — Measuring Sycophancy in Multi-turn Dialogues (SYCON)

Web:
- Cognition — "Don't Build Multi-Agents" (Walden Yan) — https://cognition.com/blog/dont-build-multi-agents
- Anthropic — "How we built our multi-agent research system" (90.2% / 80% token-variance / ~15× tokens) — https://www.anthropic.com/engineering/multi-agent-research-system
- MAST GitHub / taxonomy — https://github.com/multi-agent-systems-failure-taxonomy/MAST
