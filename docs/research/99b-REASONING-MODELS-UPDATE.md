# Reasoning-Era Update — does the synthesis still hold for test-time-compute models?

**Why this exists.** The 14-agent sweep behind `99-SYNTHESIS.md` drew most of its evidence from
*pre-reasoning* models (GPT-3.5 / early GPT-4). AAB runs **frontier test-time-compute models**
(Claude Opus 4.x with extended thinking). A focused 7-agent fleet (R1–R7) re-tested each
convergent conclusion against **2024–2026 reasoning-model research** (o1/o3, DeepSeek-R1, Claude
extended thinking, Gemini Thinking, QwQ) and returned a **CONFIRM / REFUTE / REFINE** verdict.

**Bottom line:** the synthesis **survives almost entirely — and several conclusions get
*stronger*.** Reasoning models did **not** rescue self-confidence, self-critique, or persona
accuracy. The genuine changes are three: (1) **thin the *method scaffolds* too** (don't inject
step-by-step procedures into reasoning models); (2) **spend thinking as a stakes-gated dial**, not
always-on; (3) be honest that the panel's value is **structure/auditability/engineered diversity,
not raw accuracy over one deep-thinking Opus call.** Findings files: `raw-findings/reasoning-models/R1–R7`.

---

## 1. Verdict table (original conclusion → reasoning-era status)

| # | Original convergent conclusion (99-SYNTHESIS) | Agent | Verdict | One-line delta |
|---|---|---|---|---|
| C1 | Independence before aggregation | R4 | **CONFIRM ↑ (stronger)** | Sampling-then-select / verifier committees over *independent* pools are SOTA; coverage lives in independent proposals, not chat. |
| C2 | Confidence from consistency/dispersion, not self-report | R2, R3 | **CONFIRM ↑** | Reasoning *worsens* verbalized confidence ("reasoning contamination"); but a **cheap hybrid** (2-sample + trace hedge-detection) now beats brute N-sampling. |
| C3 | Real aggregation (MoA trace-level), debias the judge | R7 | **REFINE (mostly confirm)** | Reasoning judges are **not** less biased (position bias flips to *later*; self-preference uncorrelated w/ capability); MoA trace synthesis **strengthened**; invest in the selector. |
| C4 | Cross-agent grounded red-team, not self-critique | R1 | **REFINE (lean confirm)** | Intrinsic self-correction is now *real* but **self-blind** (fixes others' errors 2–3× more than its own); keep the separate red-team. |
| C5a | Rigor in METHOD not persona; **inject method scaffolds** | R6 | **CONFIRM persona / REFUTE scaffolds** | Personas still don't buy accuracy (good — use for diversity). **But injected step-by-step scaffolds are redundant-to-harmful** for reasoning models. |
| C5b | CoT only helps math; don't overclaim expert-level | R5 | **REFINE** | TTC now lifts *general/strategic* judgment too (+23% on general judging) — but models still **lag elite experts** (Brier ~0.10 vs ~0.08). |
| C6 | Engineer diversity (heterogeneous models) | R4 | **CONFIRM ↑** | Homogeneous panels show diminishing/negative returns (coordination overhead); *model* heterogeneity + agreement-gating is what pays. |
| C7 | Close the loop: Brier + decision≠outcome | (n/a) | **UNCHANGED** | No reasoning-era evidence touches this; still the moat. |
| C8 | DQ-structured Verdict + VoI gate + kind/wicked | R5 | **CONFIRM + new failure mode** | CEO-Bench: deeper engagement with conflicting advice → **less decisive** ("integration–boldness tradeoff") → the forced-recommendation step in the Verdict is *required*, not optional. |

**Net: 0 refutations of the architecture. 1 refuted *prescription* (inject method scaffolds).
Several conclusions strengthened.**

---

## 2. The genuine changes (what to actually do differently)

### Δ1 — Thin the method scaffolds, not just the personas (R6; the biggest prompting change)
Pre-reasoning advice was "inject Self-Discover / pre-mortem / EV procedures and force step-by-step"
because weak models had no internal scratchpad. Reasoning models moved the scratchpad inside.
Now: Anthropic — *"prefer general instructions over prescriptive steps; Claude's reasoning
frequently exceeds what a human would prescribe"*; OpenAI — *"avoid chain-of-thought prompts"*;
and explicit reasoning prompting **degrades alignment monotonically** (2606.09013).
**→ Steer with goal + context + success criteria + a self-check tail; offer methods as an
optional *menu of considerations*, never a mandated pipeline.** Personas stay thin and are kept
purely as a **voice/viewpoint-diversity** device — which is the one thing they demonstrably do
(2311.10054 confirms no accuracy lift; 2606.11502 shows role-play shifts what a model *says*, not
what it represents as true). Audit targets in AAB: `emit-member-agent.ts` bodies,
`build-user-message.ts`, `build-sparring-prompt.ts`, `principle-explorer.ts`, `skill-planner.ts`.

### Δ2 — A stakes-gated thinking dial (R5; consequence × analyzability)
Extended thinking is **non-monotonic** — there's a sweet spot, and past it accuracy *degrades*:
harmful overthinking can flip an already-correct answer (early-stop recovers **+21%**, 2606.02835);
CoT can *amplify* bias **12–34%** (MIRAGE 2606.16562); on subjective/values/Theory-of-Mind tasks,
thinking "amplifies noise and induces perspective drift." A business question is **not one task** —
it splits into layers with opposite responses to thinking:

| Layer of a business question | Spend thinking? |
|---|---|
| Decompose, enumerate options, surface constraints | **Yes** |
| Unit economics / scenario math / NPV / downside | **Yes (strongest)** |
| Multi-step strategic / conditional plans | **Yes (moderate)** |
| Probability / forecast calibration | **Partial** (beats crowd, lags experts) |
| Synthesize conflicting advisors → a decision | **Mixed** — deeper engagement → *less decisive* |
| Values / taste / "what company do we want to be" | **No** (no checkable state → variance) |
| Recall a fact the model doesn't know | **No** (looping ≠ knowing) |
| Fairness / bias-sensitive judgment | **No / negative** (CoT amplifies bias) |

Current thinking models allocate compute by *difficulty*, not *consequence* — a consequence-aware
scheduler cuts cost-weighted loss **22–33%** (2606.04402). **→ Gate the thinking budget on
consequence × analyzability** (the door-type / stakes flag already proposed in §7 of the synthesis
is the natural control). Max thinking on the analytic core of a high-stakes call; low/zero on a
low-stakes or purely-subjective one.

### Δ3 — Honest positioning: the panel is not "more accurate than one Opus" (R4)
At **matched test-time compute**, a single reasoning agent **matches or beats** multi-agent debate
(2604.02460, via the Data Processing Inequality; BenchAgent 2606.05670: ≤1 of 6 MAS beats the
single-agent anchor). Older multi-agent "wins" were largely **unaccounted compute**. Multi-agent
genuinely wins only in two regimes — **breadth/parallel-context** (Anthropic's research agent:
+90% but ~15× tokens) and **heterogeneous + verifier-gated** selection — **neither is "debate."**
AAB's defensible value is therefore **structure, auditability, engineered diversity, and the
decision artifact** — exactly what DCI (2603.11781) found is worth the multi-agent premium *"only
when process accountability justifies the cost, not for raw accuracy."*
**→ Keep Round 1 strictly independent; make later rounds *agreement-gated* (ARMOR-MAD), not default
debate; prefer 3–5 sharply differentiated personas over many similar ones; invest in the
orchestrator/selector over adding agents. Document a cheap "one Opus with extended thinking" mode
for users who just want the best single answer.**

### Δ4 — Confidence: cheaper signal, plus a trace smell-test (R2, R3)
Reasoning makes verbalized confidence *worse* ("reasoning contamination effect" 2603.25052;
ρ=−0.36 between trace length and confidence quality), so C2 stands. **But the cheap-hybrid is the
new efficiency frontier:** 2-sample consistency + thinking-trace signals gets +12 AUROC at 2 samples
(2603.19118), and **a trace with no hedging markers is ~96% correct** (SELFDOUBT 2604.06389) at
~10× lower cost than semantic entropy. Caveat from R3: the trace is **monitorable but not causally
complete** (hint-reveal <20%; step-intent alignment ~62%) — **so use it as a cheap
sycophancy/hedge smell-test and may *display* it as "how this member reasoned (unverified)", but
NEVER feed trace presence/length/polish into any confidence or weighting signal.**

### Δ5 — Self-correction is real but self-blind (R1)
"LLMs can't self-correct" is now false (RL-emergent in DeepSeek-R1) — but models fix
externally-stated errors **2–3× more often** than the identical error in their own chain
(self-correction blind spot 64.5%, 2507.02778), and AAB's regime (judgment, no verifier, read-only)
is the worst case. **→ Keep the separate cross-agent red-team; extended thinking augments a member
as a first pass, it doesn't replace the board.** (Bonus: this empirically vindicates the
orchestrator's early-stop instinct against overthinking.)

### Δ6 — Reasoning judges aren't less biased; the aggregator is better (R7)
Position bias persists and *flips* to favoring later positions (2504.09946); self-preference is
uncorrelated/negatively correlated with capability (2604.22891); a "consistency-bias paradox"
appears at scale (541k judgments, 2606.19544); and a new "superficial reflection bias" lets
reasoning-shaped filler sway an LRM judge. **But trace-level MoA synthesis is corroborated and
extended** (a wrong trace in the pool costs −18pp — Pyramid MoA). **→ Run the Verdict synthesizer
on Opus-with-thinking over each member's *full reasoning trace* (never a vote/tally), and KEEP the
debias scaffolding: randomize member order, emit an explicit rubric + per-member critique before
the verdict, add a self-check tail, down-weight inconsistent traces.** Selector quality > member count.

---

## 3. What is unchanged or strengthened (don't touch)

- **Independence-first Round 1** — strengthened (R4). Highest-value architectural choice; already correct.
- **Confidence from cross-member dispersion** — strengthened (R2).
- **Engineered diversity over headcount** — strengthened (R4/R6).
- **Don't stack debate rounds** — strengthened (R5/R7: naive debate degraded judge accuracy in all configs; misinformation propagates).
- **Anti-overclaim** — confirmed (R5): above generic crowd, below elite experts (Opus 4.8 fails ~40% of expert decisions on TxBench-PP). Market AAB as a *disciplined crowd + auditable process*, not an oracle.
- **Close the loop (Brier + decision≠outcome)** — untouched; still the moat (C7).

---

## 4. Revised extended-thinking on/off map for AAB (concrete)

| AAB call site | Thinking | Effort | Why |
|---|---|---|---|
| Member response (substantive advice) | **ON / adaptive** | medium–high (stakes-gated) | real reasoning over wiki context + analytic core |
| **Board Verdict synthesizer** | **ON / adaptive** | **high** | the genuine multi-step step; today it's a one-shot `haiku`/`maxTurns:1` — **upgrade to Opus + thinking** |
| Red-team / pre-mortem pass | **ON / adaptive** | medium–high | adversarial reasoning over the leading option |
| Pre-round clarification / continue gate | **OFF or low** | — | classification-shaped; "respond directly" territory |
| Semantic-clustering / aggregation pass | **low** | — | structured extraction, cheap |

Claude-4.x prompting gotchas to apply everywhere (R6):
- **Prefill is removed on 4.6+ (400 error)** — the JSON contract must use structured outputs or the
  plain "return only JSON" instruction, **never** assistant prefill.
- **Tone down "MUST/CRITICAL"** imperatives (4.5/4.6 over-trigger) → normal "Use X when…".
- **Avoid the literal word "think"** on any thinking-OFF path (use "evaluate/consider/reason through").
- **Adaptive thinking + `effort`** replaces deprecated `budget_tokens`.

---

## 5. Roadmap deltas vs `99-SYNTHESIS.md §6`

The Tier 0–4 plan stands; apply these amendments:

- **Tier 0:** add a **trace-hedge confidence signal** (SELFDOUBT-style) alongside cross-member
  dispersion — near-free, big calibration win. Keep independent Round 1 (now even higher priority).
- **Tier 1 (Verdict):** build the synthesizer on **Opus + extended thinking over full member
  traces** (not haiku); bake in a **forced recommendation + confidence** step to defeat the
  integration–boldness "balanced mush" failure (CEO-Bench). Keep MoA + debias scaffolding.
- **Tier 1/2 (prompts):** **REMOVE injected step-by-step method scaffolds** from member/verdict/
  sparring/planner prompts; replace with goal + success-criteria + self-check. (This is a *deletion*,
  not an addition — cheap and improves quality.)
- **Cross-cutting:** add the **stakes-gated thinking dial** (consequence × analyzability) as the
  global compute control; keep gate/continue calls cheap.
- **Tier 4:** self-consistency resampling becomes **2-sample hybrid** (not k=3–5 brute force).

---

## 6. Source index (reasoning-era findings)

| Agent | Re-tested | File |
|---|---|---|
| R1 | C4 self-correction | `raw-findings/reasoning-models/R1-self-correction.md` |
| R2 | C2 calibration | `raw-findings/reasoning-models/R2-calibration.md` |
| R3 | C2/C5 faithfulness & monitorability | `raw-findings/reasoning-models/R3-faithfulness.md` |
| R4 | C1/C3/C6 multi-agent vs deep-thinker | `raw-findings/reasoning-models/R4-multiagent-vs-reasoning.md` |
| R5 | C5 test-time compute & limits | `raw-findings/reasoning-models/R5-testtime-compute.md` |
| R6 | C5 personas & prompting craft | `raw-findings/reasoning-models/R6-personas-prompting.md` |
| R7 | C3 reasoning models as judges | `raw-findings/reasoning-models/R7-reasoning-judges.md` |

Key reasoning-era arXiv anchors: 2604.02460 (single-agent ≥ MAS at matched compute), 2606.05670
(BenchAgent), 2504.00762 (ModelSwitch), 2605.14163 (verifier committee = Opus 4.5 Thinking),
2603.11781 (DCI: deliberation worth it only for accountability), 2507.02778 (self-correction blind
spot), 2603.25052 (reasoning contamination), 2604.06389 (SELFDOUBT), 2505.05410 (CoT faithfulness),
2507.11473 (CoT monitorability), 2408.03314 (TTC scaling), 2606.04402 (consequence-aware compute),
2606.17459 (CEO-Bench), 2606.02835 (harmful overthinking), 2606.16562 (MIRAGE bias amplification),
2606.19245 (TxBench-PP, Opus 4.8 = 59.3%), 2311.10054 (persona ≠ accuracy), 2606.11502 (role-play =
output shift), 2606.19544 (judge consistency-bias paradox).
