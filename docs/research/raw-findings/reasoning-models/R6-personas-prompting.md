# R6 — Personas & Prompting Craft on Frontier Reasoning Models

_Follow-up sweep re-testing C5 ("rigor lives in the method not the persona; personas don't reliably improve accuracy; use named method scaffolds; force step-by-step") against 2024–2026 evidence on Claude Opus 4.x-class reasoning models._

## Verdict: **REFINE** (with one hard REFUTE inside it)

The original C5 holds on its core claim and is, if anything, *strengthened* for reasoning models — but two of its prescriptions invert:

- **CONFIRM** — Personas/expert roles still do not reliably improve accuracy. The 2024 baseline (2311.10054) replicates and the mechanism is now understood: role-play changes what a model *says*, not what it internally represents as true (2606.11502). Persona prompting yields only "marginal gains" even on frontier reasoning models in expert tasks (2606.08251).
- **CONFIRM (sharpened)** — "Rigor lives in the method" is correct, but for reasoning models the method now lives *inside the model's thinking trace*, not in the prompt.
- **REFUTE** — "Inject thick method scaffolds (pre-mortem / base-rate / EV / Self-Discover) into the prompt" and "force step-by-step." For reasoning models this is now redundant-to-harmful. Anthropic's own guidance: *"Prefer general instructions over prescriptive steps. A prompt like 'think thoroughly' often produces better reasoning than a hand-written step-by-step plan. Claude's reasoning frequently exceeds what a human would prescribe."* OpenAI: *"Avoid chain-of-thought prompts… prompting them to 'think step by step' is unnecessary."* Explicit reasoning prompting can *degrade* output (2606.09013: "explicit reasoning prompting degrades alignment monotonically").

So: keep **thin persona**, and **thin the method scaffold too** — let the thinking do the structured reasoning, and steer it with *goals and success criteria* rather than a prescribed procedure.

## New evidence

### (a) Persona / role on reasoners — still no reliable accuracy lift
- **2311.10054** (baseline, confirmed still cited): 162 roles × 4 LLM families × 2,410 factual Qs — *"adding personas in system prompts does not improve performance"* vs no-persona control; auto-selecting the best persona is "no better than random." This is the C5 anchor and it survives.
- **2606.11502** *When Roleplaying, Do Models Believe What They Say?* (2026-06-09, cs.CL): linear truth-probes show persona induction "shifts what these models say more than what they internally represent as true." Mechanistic basis for *why* a persona doesn't buy accuracy — it's a surface output shift, not a reasoning change.
- **2606.08251** *Contemporary AI lacks the imagination to diverge…* (2026-06-06): across 25k expert ratings, "scientist persona prompting yield[s] only marginal gains." Notably reasoning models "roam a wider hypothesis space" than non-reasoning ones — the *reasoning*, not the *role*, is what widens coverage.
- **2606.09013** *Beyond Averages* (2026-06-08): structured personas helped *distributional alignment* but "explicit reasoning prompting degrades it monotonically" — a direct data point that stacking method-prompting on top of a persona backfires.
- **Caveat / where persona DOES matter:** persona still moves *behavioral / social-simulation* outcomes (PHAnToM ToM; Ψ-Bench persuasion +18%; 2511.08565 moral susceptibility). I.e., persona is a **voice/viewpoint diversity lever**, not an **accuracy lever** — exactly AAB's use case for distinct board members.

### (b) Method-scaffold redundancy on reasoners
- **Anthropic prompting docs (platform.claude.com, current — Opus 4.6/4.8):** "Prefer general instructions over prescriptive steps… Claude's reasoning frequently exceeds what a human would prescribe." Also: with adaptive thinking, *"Claude handles most multi-step reasoning internally."* Over-prompting/over-thoroughness guidance: *"Remove over-prompting… Replace blanket defaults with more targeted instructions."*
- **OpenAI reasoning best-practices:** "Keep prompts simple and direct… Avoid chain-of-thought prompts… zero-shot first, then few-shot if needed." Few-shot can *hurt* reasoning models.
- **2606.03624 / 2606.07808:** LRMs already do internal conflict-resolution and constraint reasoning; the productive interventions are *structural* (graph of constraints, self-monitoring) not *procedural lists* injected into the user turn. "Models can often detect conflicts… when explicitly prompted" → a light self-check beats a thick scaffold.
- **Overthinking literature (2505.16448, 2606.15070 ICML'26 spotlight, 2507.09662 survey):** thick scaffolds + "think step by step" can *induce* redundant overthinking and accuracy loss. Less is more is now an efficiency-AND-accuracy claim.
- **Self-Discover specifically:** Self-Discover was a *pre-reasoning* technique that made a non-reasoning model compose a reasoning structure before answering. Frontier reasoning models compose that structure inside the thinking trace natively, so an injected Self-Discover scaffold is largely redundant; the residual value (if any) is giving the model a *menu of considerations*, not a *mandatory procedure*.

### (c) Prompting-for-reasoners — concrete craft changes
- **Don't force step-by-step.** Use general directives ("think thoroughly", "reason through the tradeoffs") + explicit *success criteria*, not a numbered method.
- **Self-check beats scaffold.** Anthropic: append "Before you finish, verify your answer against [criteria]." Catches errors reliably (esp. for the Verdict synthesizer).
- **Prefilling is GONE on Claude 4.6+.** "Starting with Claude 4.6 models… prefilled responses on the last assistant turn are no longer supported [400 error]." AAB's JSON contract ("Start with `{`…") must NOT migrate to prefill — use **Structured Outputs** or a tool with an enum, or keep the current "ask for JSON only" instruction (newer models match schemas reliably when told).
- **Word "think" is a trigger.** With thinking OFF, Opus 4.5 is "particularly sensitive to the word 'think'" — prefer "consider / evaluate / reason through."
- **Adaptive thinking replaces `budget_tokens`.** `thinking:{type:"adaptive"}` + `effort` (low→max). Extended thinking with `budget_tokens` is deprecated. Model decides when to think; steerable down with "respond directly… only think when it will meaningfully improve answer quality."
- **Few-shot still works WITH thinking** — put `<thinking>` tags in examples to show the *reasoning pattern* (style transfer), not to dictate steps.
- **Tone down imperatives.** Opus 4.5/4.6 over-trigger on "CRITICAL: You MUST…" — use normal "Use X when…". Relevant to AAB's emphatic JSON/tool instructions.

## What changed vs the pre-reasoning conclusion

| C5 claim (pre-reasoning) | Status for reasoning models |
|---|---|
| Personas don't reliably improve accuracy | **CONFIRMED** + mechanism (2606.11502) |
| Rigor lives in the method, not the persona | **CONFIRMED**, but method now lives in the *thinking trace* |
| Use named method scaffolds (Self-Discover, pre-mortem, base-rate, EV) injected in prompt | **REFUTED as injected procedure** — redundant/overthinking-inducing; keep as an optional *menu*, not a mandated pipeline |
| Force step-by-step | **REFUTED** — explicitly counter-recommended by OpenAI + Anthropic; can degrade accuracy |
| Thick prompting in general | **REFUTED** — "less is more"; thin both persona and method, steer with goals + self-check |

Net: the pre-reasoning prescriptions were right that *the prompt* should carry rigor, because pre-reasoning models had no internal scratchpad. Reasoning models moved the scratchpad inside; the prompt's job is now to set **goal, context, success criteria, and a verification step** — and then get out of the way.

## Updated AAB wiring

**Keep thin-persona — but for the right reason.** AAB's design (persona lives in `.claude/agents/<slug>.md`; per-call payload in `build-user-message.ts` carries only round/context/contract) is already correct and *more* defensible now: the persona is a **voice/viewpoint diversity** device (the one thing personas demonstrably do — 2606.08251 shows reasoning widens hypothesis coverage; distinct personas keep members from collapsing into a "hivemind"), not an accuracy crutch. Do **not** thicken member personas to chase rigor.

**Thin the method scaffold too.** If any member agent body or `build-user-message.ts` instructs "work through this step by step / do a pre-mortem / compute an EV / first decompose then…", convert those to *optional considerations* + a *success criterion*, not a mandated procedure. Let Opus 4.x's thinking compose the structure. (Audit targets: member agent bodies emitted by `emit-member-agent.ts`, `build-sparring-prompt.ts`, `principle-explorer.ts`, `skill-planner.ts`.)

**How to prompt Opus-4.x members:** keep the current lean payload. Replace any imperative "MUST/CRITICAL" framing with normal phrasing (over-trigger risk). The closing "return ONLY JSON, start with `{`" instruction is fine *as an instruction* — but do not implement it via assistant prefill (400 on 4.6+); prefer Structured Outputs if/when the runner moves off the `claude` CLI's `--output-format json`.

**The Verdict synthesizer / orchestrator:** this is where thinking earns its keep. (1) Turn ON extended/adaptive thinking for synthesis (it's the genuine multi-step reasoning step: consensus/disagreement/EV across N member views). The orchestrator is currently a one-shot `haiku` with `maxTurns:1` and `allowedTools:[]` — for the *final Verdict* specifically, consider Opus with adaptive thinking + `effort: high`; keep haiku for the cheap per-round continue/gate decisions where reasoning depth isn't needed (quality-trumps-cost, but only where it buys quality). (2) Add an explicit self-check tail: "Before finalizing, verify the verdict against the strongest dissent and the user's stated success criteria." (3) Do NOT inject a fixed synthesis procedure — give it the goal (synthesize into a decision with confidence + dissent) and let it think.

**Extended-thinking on/off map for AAB:**
- Member responses (substantive advice): **ON / adaptive, medium–high effort** — real reasoning over wiki context.
- Verdict synthesizer: **ON / adaptive, high** — the highest-value reasoning step.
- Pre-round clarification gate & per-round continue/orchestrator decision: **OFF or low** — classification-shaped, "respond directly" territory; thinking adds latency for little gain.
- Avoid the word "think" in any thinking-OFF prompt path (use "evaluate/consider").

## Sources
- arXiv 2311.10054 — *Is "A Helpful Assistant" the Best Role…?* (persona ≠ accuracy; baseline)
- arXiv 2606.11502 — *When Roleplaying, Do Models Believe What They Say?* (role-play = output shift, not belief)
- arXiv 2606.08251 — *Contemporary AI lacks the imagination to diverge…* (persona "marginal gains"; reasoning widens hypothesis space)
- arXiv 2606.09013 — *Beyond Averages* (explicit reasoning prompting degrades alignment monotonically)
- arXiv 2606.03624 — *Bridging Auxiliary Constraints…* (LRMs reason over constraints internally; structural > procedural)
- arXiv 2606.07808 — *Where Instruction Hierarchy Breaks* (self-monitoring beats injected procedure)
- arXiv 2505.16448, 2606.15070, 2507.09662 — overthinking / "less is more" for accuracy AND efficiency
- Anthropic prompt-engineering docs (platform.claude.com, Opus 4.6/4.8): general-instructions-over-prescriptive-steps; self-check; prefill removed on 4.6+; adaptive thinking; tone-down imperatives; "think" sensitivity
- OpenAI reasoning best-practices (developers.openai.com): avoid CoT prompts; keep prompts simple; zero-shot first
- AAB code grounding: `src/core/discussion/build-user-message.ts`, `src/agents/emit-member-agent.ts`, `src/core/discussion/orchestrator.ts`
