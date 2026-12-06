# 13 — Prompting & System Design for Elite Analysis (the craft)

Research subagent #13 of 14. Angle: **reusable prompt/system-design patterns** that make Claude
board members, the orchestrator, and a future Verdict synthesizer produce *elite* analysis —
constitutional/critique-revise loops, structured-output elicitation, calibrated-confidence
elicitation, decomposition, rubric-guided evaluation, anti-sycophancy/anti-hedging, persona design,
and Claude-specific tactics (XML tags, prefilling caveats, extended/adaptive thinking).

Scope guard: I stay out of #9 (reasoning algorithms theory), #10 (multi-agent architecture), #11
(calibration theory/metrics), #12 (forecasting/benchmarks). I cover only the *prompt craft* that
borders those.

## Angle & methods

- arXiv via `arxiv_query.py` (the API rate-limited hard — 429s — but one query landed:
  `results/13-prompting.json`/`.md`, 20 hits on self-refine/critique). Surfaced the modern
  *critic-model* literature: Critique-RL, RCO, DeepCritic, RealCritic, CritiqueLLM.
- Web: Anthropic official prompt-engineering best-practices doc (authoritative, current models
  incl. Opus 4.8 / Fable 5), plus the canonical papers (Constitutional AI, "LLMs Cannot
  Self-Correct Reasoning Yet", the self-correction critical survey, Just-Ask-for-Calibration,
  sycophancy, least-to-most, self-consistency, persona-in-system-prompts).

The single most important finding for AAB: **intrinsic self-critique (same model, no external
signal, prompt-only) does NOT reliably improve reasoning and can degrade it** (2310.01798;
survey 2406.01297). It works only under specific conditions — decomposable/verifiable claims,
external grounding (web/tools), or *cross-model* critique. AAB's red-team and Verdict passes must
be designed around that constraint, not against it.

## Key patterns

Each: the pattern → when it works → source.

### A. Structure every prompt with XML tags
Wrap distinct content types in named tags (`<question>`, `<context>`, `<rubric>`,
`<member_responses>`, `<instructions>`, `<output_format>`). Refer to tags by name in instructions
("using the criteria in `<rubric>`…"). Reduces misinterpretation when a prompt mixes instructions +
data + examples. **When:** always, especially the orchestrator and Verdict prompts that splice many
member responses together. **Source:** Anthropic prompt-engineering doc ("Structure prompts with XML
tags"; "Use XML tags").

### B. Long-context layout: data on top, question at the bottom, quote-first
Put long inputs (member responses, wiki context) near the *top*; put the task/question *after*.
Anthropic reports query-at-end can lift quality up to ~30% on multi-document inputs. For synthesis
over many responses, ask the model to **first extract relevant quotes into `<quotes>` tags, then
reason** — this cuts through noise. **When:** Verdict synthesizer and orchestrator post-round
analysis (many member texts). **Source:** Anthropic doc ("Long context prompting", "Ground responses
in quotes").

### C. Role/persona prompting steers *tone & framing*, not *accuracy*
A role line focuses voice and what a member attends to, but multiple studies show persona prompts do
**not** reliably raise reasoning/factual accuracy and can slightly *lower* it (162-role study;
"A Helpful Assistant…" 2311.10054; "Persona is a Double-edged Sword" 2408.08631). **Implication for
AAB:** keep personas for *diversity of lens / voice*, but get analytic quality from explicit
*method scaffolds and rubrics in the body*, not from the persona title alone. **When:** member
`.claude/agents/*.md` — persona = framing; rubric = rigor. **Source:** Anthropic doc (role
prompting) + 2311.10054, 2408.08631.

### D. Decomposition prompting (least-to-most / decompose-then-solve)
Have the model break the decision into explicit sub-questions, answer each, then compose. Large
gains on compositional tasks (least-to-most 2205.10625). For AAB a decision decomposes into:
*assumptions → options → each option's upside/downside/cost → key uncertainties → recommendation*.
**When:** member reasoning scaffold and the Verdict synthesizer. **Source:** 2205.10625; reinforced
by the self-correction survey (decomposable responses are exactly where critique works).

### E. Self-consistency (sample-and-vote) beats single greedy pass
Sample several independent reasoning paths and take the majority/most-consistent answer; big lifts on
reasoning benchmarks (2203.11171). **When:** for a high-stakes Verdict, run the synthesis 3× and
reconcile (or have members already provide the diversity). Cheaper than it sounds vs. a wrong call.
**Source:** 2203.11171.

### F. Constitutional / critique-and-revise — but *grounded* or *cross-model*
Constitutional AI's core loop = generate → critique against explicit principles → revise (2212.08073).
The training-time version works; the *inference-time, same-model, prompt-only* version is the
fragile case (see Proven-vs-Contested). Make it work by: (1) critiquing against an **explicit written
rubric/principles** (not "is this good?"), (2) grounding the critique in **external evidence**
(WebSearch/Read — which AAB members already have), or (3) using a **different model/agent as the
critic** than the generator. **When:** AAB red-team/pre-mortem pass and member self-check.
**Source:** 2212.08073; survey 2406.01297; RealCritic 2501.14492 (classical LLMs can *underperform*
in self-critique but do better in cross-critique).

### G. Rubric / criteria-guided evaluation
Don't ask "critique this"; supply named criteria and require a per-criterion verdict + evidence.
Critic-model research shows *specific, step-wise, multi-perspective* critiques drive real refinement,
while shallow/generic critiques don't (DeepCritic 2505.00662; RCO 2506.22157; CritiqueLLM
2311.18702). **When:** orchestrator quality gate, red-team pass, Verdict's "weaknesses" section.
**Source:** 2505.00662, 2506.22157, 2311.18702.

### H. Calibrated-confidence elicitation: "just ask," verbalized, with rationale + flip condition
Ask the model to *state* a numeric probability/confidence in words — verbalized confidence is better
calibrated than raw token-probs for RLHF models incl. Claude (2305.14975). Strengthen it by also
requiring (a) the **rationale**, (b) **what evidence would change the estimate** (a falsification
hook), and (c) a two-stage variant: answer first, *then* assign probability. **When:** the per-member
confidence field and the Verdict's overall-confidence line. **Source:** 2305.14975.

### I. "Tell it what to do," add the *why*, and prefer general thinking instructions
Positive instructions ("write flowing prose") beat negatives ("don't use markdown"); giving the
*reason* generalizes better; and for thinking, a high-level "think deeply / reason through the
trade-offs" often beats a rigid hand-written step list on current models. **When:** all AAB system
prompts. **Source:** Anthropic doc ("Be clear and direct", "Add context", "Thinking and reasoning").

### J. Structured output: ask + schema + retry, not prefill
Get JSON reliably by (1) describing the exact schema/fields, (2) using the **Structured Outputs**
feature or a tool/enum for hard constraints, (3) retrying on parse failure. Modern Claude matches
complex schemas when *told to*. **When:** AAB already enforces a zod contract — keep the
schema-in-prompt + 5-strategy parser + retry path. **Source:** Anthropic doc ("Migrating away from
prefilled responses" → use Structured Outputs / tools).

### K. Self-check appendix
Append "Before finishing, verify your answer against [criteria]." Anthropic flags this as a reliable
error catcher (works because it's a *specified* check, i.e. pattern G, not vague self-doubt).
**Source:** Anthropic doc ("Ask Claude to self-check").

## Proven vs contested

- **PROVEN:** XML structuring; data-on-top/quote-first; decomposition; self-consistency; verbalized
  "just ask" confidence; rubric-specific critiques drive refinement; positive + reasoned
  instructions; ask-for-schema structured output.
- **CONTESTED / FALSE-IF-NAIVE — intrinsic self-correction.** "LLMs Cannot Self-Correct Reasoning
  Yet" (2310.01798): with no external feedback, self-correction often *fails to help and can hurt*;
  apparent wins usually leaked oracle labels or started from deliberately weak first drafts. The
  critical survey (2406.01297): "the bottleneck is feedback generation" — refinement is easy *given*
  good feedback, but a model generating its own feedback is the weak link. It works only for
  **decomposable** claims, **tool/knowledge-verifiable** tasks, or **cross-model** critique.
  → AAB takeaway: red-team must be *grounded* (members have WebSearch/Read) and ideally *cross-agent*,
  and must critique against an *explicit rubric*, never "find problems with this."
- **CONTESTED — does persona prompting change substance?** Mostly **no** for accuracy (2311.10054;
  2408.08631; 162-role study). Personas change *voice and which considerations surface* — valuable for
  a board's *diversity*, useless as a substitute for analytic scaffolding. → Keep personas thin on
  "you are brilliant," thick on *method* (what this lens checks, in what order).
- **PROVEN BUT EVOLVING — sycophancy.** RLHF models (incl. Claude) tend to agree with the user's
  stated view (2310.13548); preference data rewards agreement over truth. Prompting can partly
  counter it: instruct independence, withhold the user's preferred answer from the critic, ask for
  disconfirming evidence first. → directly motivates AAB's anti-sycophancy block below.
- **CLAUDE-SPECIFIC GOTCHA — prefilling is gone on 4.6+.** Prefilled last-assistant-turn messages
  return a 400 error on Claude 4.6+ and Fable/Mythos. The classic "prefill `{` to force JSON" /
  "prefill `<thinking>`" tricks no longer work on current models. Use Structured Outputs, explicit
  "respond directly without preamble," or output-in-XML-tags instead. AAB shells out to the local
  `claude` CLI — whichever model it resolves to may be 4.6+, so **do not build any new feature on
  prefill.** (Anthropic doc, "Migrating away from prefilled responses".)
- **CLAUDE-SPECIFIC — thinking is now adaptive.** Opus 4.6+/Sonnet 4.6 use `thinking:{type:"adaptive"}`
  + an `effort` knob; `budget_tokens` is deprecated. "Think deeply" beats prescriptive step lists.
  Note for AAB's orchestrator (a `haiku`, `maxTurns:1` one-shot): older Haiku is sensitive to the
  word "think" when thinking is off — prefer "consider/evaluate/reason through." (Anthropic doc.)

## Wiring into AAB

Concrete, drop-in patterns. File pointers: member system prompts =
`.claude/agents/<slug>.md`; member user message = `src/core/discussion/build-user-message.ts`;
orchestrator (gate + post-round) = `src/core/discussion/orchestrator.ts`; contracts =
`src/core/parsing/llm-response-schemas.ts`.

### 1. Member system prompt (`.claude/agents/*.md` body)
Keep the persona thin; add a *method scaffold + rubric + anti-sycophancy + confidence block*. Suggested
body (after the `# AAB:GENERATED` marker):
```
You are <persona> on an advisory board. Your persona sets your LENS and VOICE; your RIGOR comes
from the method below — apply it regardless of persona.

<method>
Reason through the decision in this order, then answer:
1. Restate the decision and the 2-4 sub-questions it really turns on.
2. State the key assumptions you are making and which are load-bearing.
3. Lay out the realistic options. For each: upside, downside, rough cost/effort, and the single
   biggest risk. Quantify wherever you honestly can (ranges are fine; say so).
4. Name the 1-3 uncertainties that would most change your view.
5. Give your recommendation and WHY it beats the runner-up.
</method>

<independence>
Do not agree with the user just because they seem to favor an option. If the popular or implied
answer is wrong, say so plainly and give the reason. State disagreement before agreement.
Avoid hedging: take a position. If you are genuinely uncertain, say "uncertain because X" rather
than vague qualifiers.
</independence>

<grounding>
Use WebSearch/Read to check any load-bearing factual claim before relying on it. Mark unverified
claims as assumptions.
</grounding>

<confidence>
End with a confidence line: a probability 0-1 that your recommendation is the right call, a one-line
rationale, and "What would change my mind: <the specific evidence>".
</confidence>
```
Rationale: personas-don't-change-accuracy (2311.10054) → put rigor in the method; sycophancy
(2310.13548) → independence block; verbalized confidence (2305.14975) → confidence block;
decomposition (2205.10625) → ordered sub-questions; self-correction needs grounding (2406.01297) →
grounding block.

### 2. Orchestrator (`orchestrator.ts`)
- Wrap inputs in XML: `<question>`, `<member_responses>` (each `<response member="…">`),
  `<prior_rounds>`. Put them *above* the instruction (pattern B).
- For the quality/consensus gate, give **named criteria** and require a per-criterion judgment, not a
  vibe ("is there genuine disagreement? is any claim unverified? is confidence over/under-stated?").
  (G: 2505.00662 / 2311.18702.)
- It runs `haiku`, thinking off, `maxTurns:1` → avoid the bare word "think"; say "evaluate" /
  "reason through" (Anthropic Haiku note). Keep asking for strict JSON via schema + the existing
  retry/fallback path; **never prefill** (4.6+ gotcha).

### 3. NEW Verdict synthesizer
This is where the elite-analysis patterns compound. Recommended prompt skeleton:
```
<member_responses> …each member's structured output… </member_responses>
<question> …the decision… </question>

First, in <quotes> tags, pull the load-bearing claims and the points of genuine disagreement.
Then produce the Board Verdict:
<verdict>
  - Recommendation (one decisive sentence; name the option that wins and over what).
  - Why (the 2-3 reasons that actually decide it).
  - Dissent (the strongest case AGAINST, stated by its best advocate — do not strawman).
  - Key assumptions this verdict rests on.
  - Confidence: probability 0-1 + one-line rationale + "what would change it".
  - Decision quality: what we'd need to know to be sure, and the cheapest way to learn it.
</verdict>
```
- Quote-first (B) cuts noise across many responses; explicit *Dissent* section operationalizes
  anti-sycophancy + diversity; confidence line uses 2305.14975.
- For high-stakes calls, run this synthesis 3× and reconcile (self-consistency, 2203.11171).

### 4. Red-team / pre-mortem pass
Design it as a **grounded, cross-agent, rubric-driven** critique — NOT intrinsic self-critique
(2310.01798 / 2406.01297). Concretely:
- Use a *different* board member (or a dedicated "skeptic" agent) than the one being critiqued, or at
  minimum a fresh orchestrator call — RealCritic (2501.14492) shows cross-critique > self-critique.
- Pre-mortem framing: "Assume it's 12 months later and this decision failed. In `<failure_modes>`,
  list the most likely reasons, each with a probability and a leading indicator we could watch now."
- Critique against an explicit checklist (unverified assumptions, ignored option, downside not
  quantified, base-rate neglect, single point of failure) and require the agent to **WebSearch/Read
  to substantiate** each flagged risk (grounding is what makes critique reliable).

### 5. Confidence-elicitation block (reusable, members + Verdict)
```
Confidence: a probability from 0.00 to 1.00 that this recommendation is correct.
Rationale: one sentence on what drives that number.
What would change my mind: the single most decisive piece of evidence, and which direction it'd push.
```
Add a corresponding `confidence` (number) + `confidenceRationale` + `flipCondition` field to the zod
schema (`llm-response-schemas.ts`) so it's enforced, not optional. (2305.14975.)

### Claude-specific tactics summary
- **XML tags** everywhere for multi-part prompts (members, orchestrator, Verdict).
- **No prefilling** — broken on 4.6+; use Structured Outputs / "no preamble" / output-in-tags.
- **Thinking:** for member calls on a thinking-capable model, "reason through the trade-offs deeply"
  > rigid steps; for the Haiku orchestrator with thinking off, use "evaluate/consider," ask for a
  self-check before the final JSON.
- **Positive, reasoned instructions** ("state disagreement plainly because the board's value is
  independent judgment") over bare prohibitions.

## Sources

Papers (arXiv):
- Constitutional AI: Harmlessness from AI Feedback — 2212.08073
- Large Language Models Cannot Self-Correct Reasoning Yet — 2310.01798
- When Can LLMs Actually Correct Their Own Mistakes? (critical survey) — 2406.01297
- Just Ask for Calibration (verbalized confidence) — 2305.14975
- Towards Understanding Sycophancy in Language Models — 2310.13548
- Least-to-Most Prompting — 2205.10625
- Self-Consistency Improves Chain-of-Thought — 2203.11171
- Personas in System Prompts Do Not Improve Performance ("A Helpful Assistant…") — 2311.10054
- Persona is a Double-edged Sword — 2408.08631
- RealCritic (closed-loop critique eval; self- vs cross-critique) — 2501.14492
- DeepCritic (deliberate step-wise critique) — 2505.00662
- Refinement-oriented Critique Optimization (RCO) — 2506.22157
- CritiqueLLM (informative critique generation) — 2311.18702
- Critique-RL (two-stage RL for critics) — 2510.24320

Vendor docs:
- Anthropic — Prompting best practices (XML tags, role prompting, long context, structured output,
  prefill deprecation on 4.6+, adaptive thinking, self-check, anti-sycophancy framing):
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Anthropic — Use XML tags to structure prompts:
  https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags

Local digest: `docs/research/raw-findings/arxiv/results/13-prompting.{md,json}`
