# 07 — Strategy, Systems Thinking, Scenario Planning & Second-Order Reasoning

Research subagent #7 of a 14-agent decision-intelligence sweep for AAB (AI advisory-board CLI).
Angle: how great strategists stress-test a decision across **futures** and **feedback loops** — and how to wire those moves into AAB's board members, orchestrator, and Verdict.

---

## Angle & methods

I focused on the canonical strategist toolkit for reasoning beyond first-order, single-future thinking:

- **Scenario planning** (Pierre Wack / Shell) — building 2-4 divergent *plausible* futures, not forecasts.
- **Systems thinking** (Donella Meadows) — 12 leverage points, stocks/flows, feedback loops, delays.
- **Pre-mortem** (Gary Klein / Kahneman) — prospective hindsight; I own the pre-mortem mechanics for the product.
- **Second-/third-order consequences** ("and then what?") — Futures Wheel, Howard Marks' second-level thinking.
- **Competitive-reaction / war-gaming / red-teaming** — anticipating rivals' responses.
- **Reversibility & optionality** — Bezos Type 1/Type 2 doors, real-options framing.
- **Wardley mapping** — value-chain + evolution to locate where to compete.
- **Consequence scanning** — lightweight intended/unintended consequence sweep.

Methods: WebSearch + WebFetch on primary sources (Meadows' essay, Wack HBR, Klein premortem, Farnam Street, Wardley, doteveryone), plus arXiv via the local client. arXiv yielded several **directly relevant 2024-2026 papers** on AI-driven foresight (Futures Wheel with agents, strategic-foresight tournaments, causal-loop leverage-point simulation, theory-to-protocol foresight) — these are the strongest evidence that LLM agents are *already* good at breadth-of-consequence generation but need human/structured judgment for plausibility.

---

## Key frameworks & findings

### 1. Scenario-build procedure (Wack / Shell)

Wack's method is explicitly **anti-forecast**. The procedure:

1. **Separate predetermined elements from critical uncertainties.** Predetermined elements are "events already in the pipeline whose consequences have yet to unfold" (his Ganges analogy: once monsoon rains fall upstream, downstream flooding is inevitable). Critical uncertainties are the genuinely open variables. *Deep analysis shrinks the set of true uncertainties* — many "uncertainties" are actually predetermined.
2. **Pick the 2 most important, most uncertain drivers** → cross them into a 2×2, or hand-craft **2-4 divergent storylines**. Keep them *plausible*, not probabilistic (don't assign odds — that re-collapses to a forecast).
3. **Make scenarios divergent**, each internally coherent, each tells a story of *how* the world gets there (not just an end-state).
4. **First-generation scenarios** build understanding of system interconnections; **decision scenarios** (second-generation) actually change what executives *perceive* — the goal is "reperception," aligning the decision-maker's mental model with external reality.
5. For each scenario: derive **robust strategies, contingency plans, and early-warning indicators** ("signposts" that tell you which scenario is materializing).

Test of a good scenario: it forces a *decision*, and at least one scenario should make the leadership uncomfortable.

### 2. Meadows' 12 leverage points (least → most powerful)

Counterintuitive numbering: **12 = weakest, 1 = strongest.** Higher leverage = more counterintuitive + more system resistance.

12. Constants, parameters, numbers (taxes, subsidies, standards) — most-attempted, least effective.
11. Sizes of buffers / stabilizing stocks relative to flows.
10. Structure of material stocks & flows (infrastructure, networks).
9. Length of delays relative to rate of change (delays cause oscillation/overshoot).
8. Strength of negative (balancing) feedback loops.
7. Gain around driving positive (reinforcing) feedback loops.
6. Structure of information flows (who has access to what info) — **hugely underused; transparency changes behavior faster than rules.**
5. Rules of the system (incentives, punishments, constraints).
4. Power to add/change/self-organize system structure.
3. Goals of the system.
2. Mindset/paradigm the system arises from.
1. Power to transcend paradigms.

**Meadows' key caution:** people intuitively find leverage points but "push them in the WRONG DIRECTION" (e.g., chasing growth to fix problems growth causes). The higher the leverage, the more the system resists. "No cheap tickets to mastery."

### 3. Pre-mortem — step by step (Klein / Kahneman)

Mechanism: **prospective hindsight** — imagining an event *has already happened* increases ability to correctly identify reasons for outcomes by **~30%** (Mitchell, Russo, Pennington). Grammatical shift from "what could go wrong" (conditional) to "what *did* go wrong" (past tense) is the trick; it creates psychological distance.

Procedure (15-30 min):
1. **Brief** the team on the plan/decision.
2. **Set the frame:** "Imagine it's [6-12 months] from now. The project has failed — completely, embarrassingly. No debate that it failed; it did."
3. **Silent individual writing** (1-3 min each): everyone independently lists plausible reasons for the failure.
4. **Round-robin sharing:** read aloud, one reason each, recorded without argument/objection.
5. **Group review:** cluster into themes.
6. (Optional) **Assign likelihoods** (mini-Delphi).
7. **Convert to mitigations / assumptions to test / early-warning signs.**

**Critical facilitation note:** the most common failure mode is running it with dominant senior leaders present — their presence collapses candor. The "no objections" rule is what protects the quietest dissenter.

### 4. Second-/third-order consequence scanning

- **The question is "And then what?"** (Howard Marks' second-level thinking; Farnam Street). First-level thinking is an opinion about the future; second-level thinks in *interactions and time*. Most bad decisions come from ignoring 2nd/3rd-order effects, *especially* when the first-order effect confirms a bias.
- **Futures Wheel** (strategic foresight): write the decision in the center; radiate **first-order** consequences, then **second-order** (consequences of each consequence), then **third-order**. arXiv 2602.08565 (FAccT-adjacent, 2026): AI agents ran the Futures Wheel and generated **86-110 consequences → 27-47 unique risks per use case**, much broader systemic coverage than experts (who found *fewer but more-likely* risks) or laypeople (more emotionally salient, less systemic). **Recommended hybrid:** agents for breadth, humans for plausibility grounding. Directly maps to AAB's "many board members → orchestrator judgment" shape.
- **Consequence scanning** (doteveryone): lightweight 3-question sweep — *What are intended and unintended consequences? Which positive ones do we want to amplify? Which negative ones do we mitigate/act on?* Note: intended ≠ positive, unintended ≠ negative. Two phases: ideation, then action.

### 5. Competitive-reaction analysis (war-gaming / red-teaming)

- **War game:** match a draft plan against anticipated competitor/regulator/stakeholder reactions → adjust the plan. **Red team:** an independent group *plays the competitor* and attacks the Blue Team's assumptions.
- Repeated finding: **leaders systematically underestimate competitor and gatekeeper reactions**, turning smart ideas into costly misfires. The core move: "If we do X, how do rivals/regulators/customers respond — and *then* what's our counter?"
- arXiv 2405.06957 (business wargaming) and 2508.00478 (CyGATE, LLM + game theory POSG attacker-defender) show LLMs can run multi-turn adversarial reaction loops.

### 6. Reversibility & optionality

- **Bezos Type 1 (one-way door, irreversible)** → decide slowly, deliberately, ~90% info. **Type 2 (two-way door, reversible)** → decide fast at **~70% certainty**, course-correct. Organizational pathology: applying Type-1 rigor to Type-2 decisions → slowness and timidity.
- **Real-options framing:** prefer decisions that *preserve future optionality*; value the ability to stage, pilot, or back out. A reversible bet is worth more than an irreversible one of equal expected value because it carries embedded option value.

### 7. Wardley mapping

Plot the value chain on two axes: **visibility to user** (y) × **evolution stage** (x: Genesis → Custom-built → Product → Commodity). Reveals where components are headed, where to build vs. buy, where to expect commoditization, and where competitive advantage actually lives. Doctrine phases: (I) stop self-harm, (II) become context-aware, (III) better for less, (IV) continuously evolving. Heavyweight for a CLI to auto-generate, but the *evolution lens* ("is this capability heading to commodity?") is a cheap prompt.

---

## Proven vs contested

**Well-established / proven:**
- Pre-mortem's prospective-hindsight ~30% improvement is the most empirically grounded single technique here (Mitchell/Russo/Pennington 1989; popularized Klein HBR 2007, Kahneman *Thinking Fast and Slow*).
- Scenario planning's value is historically validated (Shell anticipating the 1973 oil shock and 1986 price collapse) — but it's a *process* benefit (reperception, preparedness), not predictive accuracy.
- Second-order thinking and reversibility framing are widely adopted, low-controversy heuristics.

**Contested / nuanced:**
- **Meadows' leverage-point *ranking* is heuristic, not empirically ordered.** Recent work (systemsthinkingalliance critiques; arXiv 2508.05659 D2D, which *simulates* CLDs to rank leverage points under uncertainty) shows the ordering is context-dependent and benefits from quantitative modeling. Use the list as a *checklist of intervention depth*, not gospel ranking.
- **Wack's "scenarios eliminate uncertainty" claim is strong** and disputed — most modern practitioners treat scenarios as managing/illuminating uncertainty, not removing it.
- **LLM foresight quality:** arXiv 2602.01684 found frontier LLMs *beat* human managers/MBAs at prospective venture forecasting (rank corr up to 0.74 vs human 0.04-0.45) — encouraging — but 2604.27997 found AI brainstorming helped *general* impact assessment but **not specialized** domains, and warned AI should "offer hints not solutions" during early ideation. Implication for AAB: agents are strong at *breadth*; don't let them prematurely converge.

---

## Wiring into AAB (concrete)

**A. Pre-mortem pass (highest leverage, cheapest to build).**
Add an optional orchestrator-driven round after the board reaches a draft recommendation: a single `claude -p` orchestrator call (or one dedicated "red-team" member) framed in **prospective hindsight**: *"It is 12 months later. This decision failed badly. List the most plausible reasons it failed."* Run it as silent generation (don't show it the consensus framing as something to defend) → cluster → emit a **"Pre-mortem / Failure Modes"** block + **mitigations + early-warning signposts** in the Verdict. This directly serves levers (3) red-team/pre-mortem and (2) honest confidence. Mirror Klein's "no objections" rule: prompt the model NOT to rebut the failure reasons.

**B. "Scenarios" section in the Board Verdict.**
Add a Verdict subsection that asks members/orchestrator to (1) name the **predetermined elements** vs **critical uncertainties** of the question, then (2) sketch **2-3 divergent plausible scenarios** (not probabilities), and (3) note which recommendation is **robust across all scenarios** vs scenario-dependent, plus **signposts** for which future is unfolding. Serves lever (1) synthesized Verdict and (6) real decision methods. Keep it to 2-3 scenarios to avoid token bloat and to match Wack's discipline.

**C. Second-order "and then what?" prompting for members (Futures Wheel mini).**
Inject into the member prompt builder (`build-user-message.ts`) a required reasoning step: *"For your key recommendation, trace second- and third-order consequences: 'and then what?' at least two hops out — including who reacts and how."* The Futures Wheel evidence shows agents excel at breadth here; the orchestrator then prunes to the plausible/material ones (agents-for-breadth, judgment-for-plausibility = AAB's exact architecture). Cheap, high-yield.

**D. Reversibility / optionality framing on every recommendation.**
Have the orchestrator tag the decision (or each action item) as **Type 1 (one-way, irreversible — decide carefully)** vs **Type 2 (two-way, reversible — decide fast, ~70% info, pilot it)**, and surface **what preserves optionality** (stage it, pilot, set a kill-criterion). This is a one-line schema add and reframes confidence honestly — a reversible bet tolerates lower confidence. Serves levers (2), (4), (6).

**E. Competitive-reaction round (game-theoretic).**
Add an optional round where one member (or the orchestrator in a red-team persona) plays the **rival/regulator/key stakeholder**: *"If we do X, how does [competitor] respond, and then what's our counter-move?"* Run 1-2 reaction-counter hops. Catches the documented failure mode of underestimating competitor reactions. Pairs naturally with the pre-mortem pass and with AAB's existing multi-member spawn model.

**Bonus (lighter touches):**
- **Consequence-scanning quadrant** (intended/unintended × positive/negative) as a compact Verdict table — trivially promptable.
- **Leverage-point lens for action items:** when the board proposes interventions, prompt: *"Is this a weak leverage point (a parameter tweak) or a deep one (rules, goals, paradigm)?"* Nudges higher-quality action items per Meadows.
- **Evolution lens (Wardley-lite):** "Is this capability heading toward commodity?" as a one-line strategic check, without building full maps.

---

## Sources (URLs / arXiv IDs)

**Scenario planning (Wack / Shell):**
- Pierre Wack, "Scenarios: Uncharted Waters Ahead," HBR Sep 1985 — https://hbr.org/1985/09/scenarios-uncharted-waters-ahead (PDF: https://wiki.santafe.edu/images/d/d9/Wack.pdf)
- "Scenarios: Shooting the Rapids," HBR Nov 1985 — https://hbr.org/1985/11/scenarios-shooting-the-rapids
- "Re-reading Pierre Wack on scenarios" — https://thenextwavefutures.wordpress.com/2017/12/09/pierre-wack-on-scenarios-shell/
- "Living in the Futures," HBR 2013 (Shell history) — https://rolandkupers.com/wp-content/uploads/2013/06/Link-14.pdf

**Systems thinking / leverage points (Meadows):**
- "Leverage Points: Places to Intervene in a System" — https://donellameadows.org/archives/leverage-points-places-to-intervene-in-a-system/ (PDF: https://donellameadows.org/wp-content/userfiles/Leverage_Points.pdf)
- Twelve leverage points (Wikipedia) — https://en.wikipedia.org/wiki/Twelve_leverage_points
- Critiques — https://systemsthinkingalliance.org/transforming-systems-with-leverage-points-insights-and-critiques-and-future-directions/

**Pre-mortem (Klein / Kahneman):**
- "Performing a Project Premortem," HBR 2007 — https://hbr.org/2007/09/performing-a-project-premortem
- Gary Klein, premortem — https://www.gary-klein.com/premortem
- The Uncertainty Project, pre-mortem tool (step-by-step) — https://www.theuncertaintyproject.org/tools/pre-mortem

**Second-order thinking / consequence scanning:**
- Farnam Street, second-order thinking — https://fs.blog/second-order-thinking/
- Consequence Scanning (doteveryone) — https://doteveryone.org.uk/project/consequence-scanning/
- How to run a consequence-scanning workshop — https://medium.com/salesforce-ux/how-to-run-a-consequence-scanning-workshop-4b14792ea987

**Reversibility / optionality (Bezos):**
- Reversible & irreversible decisions (Farnam Street) — https://fs.blog/reversible-irreversible-decisions/
- Type 1 / Type 2 decisions — https://www.theuncertaintyproject.org/tools/decision-types

**Competitive reaction / war-gaming:**
- "Playing to Win: Red Teaming and Business War Gaming" — https://www.linkedin.com/pulse/playing-win-power-red-teaming-business-war-gaming-bob-roitblat
- War-gaming competitive simulation framework (Umbrex) — https://umbrex.com/resources/frameworks/marketing-frameworks/war-gaming-competitive-simulation-framework/

**Wardley mapping:**
- Mapping 101 — https://www.wardleymaps.com/guides/wardley-mapping-101
- Evolution stages — https://www.wardleymaps.com/glossary/evolution-stages

**arXiv (AI-driven foresight — directly relevant):**
- 2602.08565 — Agent-Supported Foresight (Futures Wheel with agents; 86-110 consequences/run; agents-breadth + humans-judgment hybrid)
- 2602.01684 — Strategic Foresight of LLMs (venture tournament; LLMs rank-corr to 0.74 vs humans 0.04-0.45)
- 2604.27997 — When/How AI Should Assist Brainstorming for impact assessment (hints not solutions; helped general not specialized)
- 2508.05659 — Diagrams-to-Dynamics (D2D): simulating CLD leverage points under uncertainty
- 2604.09597 — Theory-to-Protocol: executable PRECOG/foresight protocols (5-step, measurable)
- 2405.06957 — Business Wargaming & intelligence for foresight
- 2508.00478 — CyGATE: LLM + game-theoretic (POSG) attacker-defender reaction modeling
- 2402.11400 — System Dynamics Bot: LLM auto-builds causal loop diagrams from text (~60% link recall)
- 2503.05857 — SYMBIOSIS: systems-thinking co-pilot translating CLD/stock-flow ↔ natural language
- Raw query dumps: `arxiv/results/07-strategy.{md,json}`, `07-leverage.{md,json}`, `07-premortem.{md,json}`
