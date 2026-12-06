# Group Decision-Making & Deliberation Quality — Research for AAB

> Subagent #8 of the AAB decision-intelligence sweep. Angle: **how groups decide WELL**.
> AAB *is* a group-deliberation system, so this is load-bearing. The central, repeated finding
> across both the human and LLM-multi-agent literatures: **independence before aggregation beats
> interactive deliberation for accuracy**, and AAB's current sequential "read each other's answers"
> round-1 design sits squarely in the failure mode the research warns against.

## Angle & methods

Scope: wisdom of crowds & its four preconditions; why independence matters (anchoring/information cascades, groupthink); Delphi / estimate-talk-estimate; dialectical inquiry vs devil's advocacy; sequence/order effects; brainwriting vs brainstorming; aggregation & voting rules (Condorcet, judgment aggregation, surprisingly-popular); psychological safety; and the directly-transferable **LLM multi-agent debate (MAD)** literature, which has independently re-derived the human findings in 2024-2026.

Methods: arXiv client (3 queries, ~80 papers triaged across wisdom-of-crowds / cascades / LLM-debate), plus targeted WebSearch+WebFetch on the canonical human sources (Surowiecki, Galton, Janis, Lorenz et al. 2011 PNAS, Prelec et al. Nature 2017, Edmondson 1999, Delphi/dialectical-inquiry meta-analyses, brainwriting/production-blocking).

## Key frameworks & findings

### 1. Preconditions for crowd wisdom (Surowiecki / Galton / Page)
Surowiecki's four conditions — **diversity** (private info/interpretation), **independence** (opinions not determined by others), **decentralization** (local/specialized knowledge), **aggregation** (a real mechanism to combine). Galton's 1907 ox-weight: 787 villagers' median ~1 lb off 1,197 lb true weight. Page's **Diversity Prediction Theorem**: collective error = average individual error − diversity. Diversity is not a nicety; it is half the equation — a group can be made more accurate either by better members *or* by more diverse members.
- *Caveat from the data*: the diversity-prediction-theorem is contested empirically. Nobre & Fontanari (arXiv:2001.10039) and Reia & Fontanari (arXiv:2008.01485, "much ado about nothing") found **no significant correlation** between prediction diversity and collective error in real datasets, and that a real-world crowd beats *most* individuals only ~70% of the time. So "average everyone" is a weak baseline; the leverage is in *smart* aggregation (see §4), not raw averaging.

### 2. Cascade / groupthink mechanisms (why independence matters)
- **Lorenz, Rauhut, Schweitzer & Helbing 2011 (PNAS, N=144)** — the keystone. Even *mild* social influence (just seeing others' estimates) **undermines** the wisdom of crowds: it sharply narrows the diversity of opinions *without improving* collective accuracy, while simultaneously **boosting individuals' confidence** — a "confidence effect" that makes the now-wrong consensus *feel* more reliable. This is precisely AAB's risk.
- **Mavrodiev & Schweitzer (arXiv:2008.10423, 2007.15508)**: social influence enhances the crowd only in the rare case where the *initial* collective error is large; in most cases it pushes the group's average *farther* from truth. **Individual conviction (stickiness to one's prior) protects the crowd.** Almaatouq et al. (arXiv:2006.12471, PNAS) reconcile conflicting results: outcome depends on the interaction of network *centralization* and the *initial estimate distribution* — decentralized influence among diverse initial estimates helps; centralized influence (one loud voice / first speaker) hurts.
- **Information cascades & Asch conformity**: agents rationally discard private signals once enough predecessors have spoken; Ristache et al. (arXiv:2406.07805) show a handful of "stooges" can swing a connected crowd's MSE by 50-200%. **Order matters: whoever speaks first anchors the chain.**
- **Janis groupthink**: antecedents = high cohesion + insulation + **directive leadership signaling a preferred answer** + stress/time pressure. Symptoms: illusion of unanimity (silence read as assent), self-censorship, mindguards, pressure on dissenters. Bay of Pigs is the canonical case. Prevention = *structural*: assigned devil's advocate, outside experts, impartial leader who withholds their view, explicit norms valuing critique.
- **Becker, Guilbeault & Smith, "The Crowd Classification Problem" (arXiv:2104.11300, econ.GN)** — crucial for AAB because AAB outputs *decisions* (build/buy, ship/don't), not just point estimates. Finding: social influence reliably improves *numeric estimates* but can make *binary choices LESS accurate* — it grows the majority's vote share regardless of whether the majority is right. Initially-wrong groups get *more* wrong-but-confident after discussion. Striking corollary: exchanging numeric estimates before voting can make the *vote* worse even as the *average estimate* gets better. **Recommendation in the paper: avoid voting for accuracy-critical decisions; aggregate the underlying estimates instead.**

### 3. Structured-dissent methods that work
- **Delphi / Estimate-Talk-Estimate (ETE)**: experts estimate *independently and anonymously*, see an *aggregated* summary (not who-said-what), then re-estimate over rounds. Anonymity + aggregation deliberately strips out the dominance, anchoring, and bandwagon effects of face-to-face talk while keeping the information-sharing benefit. This is the gold-standard template for AAB.
- **Devil's advocacy vs Dialectical inquiry** (Schwenk/Schweiger meta-analysis): both beat unstructured expert consensus on decision quality; both inject structured conflict. Devil's advocacy (one assigned critic of the leading option) is simpler and at least as effective as dialectical inquiry (build two opposed plans, synthesize) on ill-structured problems. Caveat: rotating/assigned advocacy can become ritualistic — genuine, owned dissent is stronger.
- **Brainwriting / Nominal Group Technique > brainstorming**: classic, robust result — **interacting brainstorming groups under-produce vs "nominal groups"** (same people working silently then pooled) in both quantity and quality, due to **production blocking** (waiting your turn suppresses your own train of thought) and evaluation apprehension/conformity. Write-then-share beats talk-in-sequence. Direct analogue: AAB members generating in parallel then pooling > members responding in a visible thread.
- **Edmondson psychological safety (1999, ASQ)**: teams where members trust they won't be punished for speaking up *report more errors and learn faster*. For AAB, "safety" means the orchestrator must actively *protect and surface* the dissenting member rather than smoothing toward agreement.

### 4. Aggregation & voting rules (turning member judgments into a Verdict)
- **Condorcet Jury Theorem**: if each independent voter is >50% likely correct on a binary, majority accuracy → 1 as n grows. **Hard dependency on independence** — correlated voters break it. AAB members reading each other = correlated = theorem void.
- **Judgment aggregation** (Slavkovik tutorial arXiv:1607.03307; Lang/Pigozzi/Slavkovik taxonomy arXiv:1502.05888; Endriss arXiv:1401.5863): the formal theory of combining logically-linked yes/no judgments. **Discursive dilemma / doctrinal paradox**: proposition-wise majority can yield a *logically inconsistent* collective position even when every member is individually consistent — i.e., averaging conclusions can contradict averaging premises. Implication: a Verdict should aggregate at the *reasoning/premise* level, not just tally final recommendations. Probabilistic aggregation (Ivanovska & Slavkovik arXiv:1907.09111) exists for confidence-weighted opinions.
- **Surprisingly Popular algorithm (Prelec, Seung, McCoy, Nature 2017)** — the single highest-leverage import. Ask each respondent **two** things: (1) their answer, and (2) their *prediction of how others will answer* (the meta-prediction). Pick the answer that is **more popular than the crowd predicted it would be** — not the plurality answer. Rationale: people who hold the correct-but-minority view uniquely *know why* others are wrong, so they predict the wrong answer's popularity accurately; the truth is systematically *under-predicted*. Reduced errors **21.3%** vs majority vote, **24.2%** vs confidence-weighted vote, across geography, medical diagnosis, art valuation. Combines a "democratic" input with an "elitist" (informed-minority) output — exactly what an advisory board wants.
- **Reward-the-accurate-minority** (Mann & Helbing arXiv:1611.03899): incentive schemes that reward correct *minority* predictions preserve diversity and beat majority/market schemes that cause herding. **Confidence-weighted, minority-aware aggregation** beats plain averaging (De Polavieja & Madirolas arXiv:1406.7578: taking the median of only the *low-social-influence* subgroup removes crowd bias).

### 5. The LLM multi-agent literature has re-derived all of this (2024-2026)
This is the most directly actionable body of work because it's about *exactly AAB's substrate*.
- **"Demystifying Multi-Agent Debate" (arXiv:2601.19921)**: vanilla MAD often *underperforms simple majority vote* despite higher cost. Under homogeneous agents + uniform belief updates, debate is provably correctness-preserving (can't help). Two missing ingredients identified: **(i) diversity of initial viewpoints, (ii) explicit calibrated confidence communication**. Adding both beats majority vote. → AAB needs diverse personas *and* members stating calibrated confidence.
- **"Preserving Disagreement" / AI Council (arXiv:2604.26561)**: LLM councils suffer **artificial consensus** — evaluators converge regardless of assigned value perspective. **Architectural heterogeneity** (different *models* per persona) cut first-choice concentration 70.9%→46.1%. Reports *negative* results from naive Delphi designs and a fidelity-diversity tradeoff. → diversity must be engineered, not assumed from persona prompts alone.
- **"Not All Flips Are Conformity" (arXiv:2606.00820)**: decomposes why agents change answers — **strict conformity is ~29% of flips and is predominantly HARMFUL (57-77% correct→wrong)**. Even *vacuous* reasoning persuades resistant agents (20-39% error adoption). Harmful conformity is predictable from round-0 features (AUC 0.79). → AAB's sequential reads are a conformity-injection vector.
- **"12 Angry AI Agents" (arXiv:2605.01986)** & **Bias-amplification-in-LLM-as-judge (arXiv:2505.19477)**: **anchoring is the dominant failure mode** in jury-style LLM deliberation; debate *amplifies* position/verbosity/bandwagon bias after round 1. **Bandwagon bias is real and grows.**
- **"Key Decision-Makers in MAD" (arXiv:2511.11040)**: role *position* matters — a "Truth Last" allocation (the correct/strong view speaks last, not first) improved accuracy up to 22%. **Sequence effects are first-order even for LLMs.**
- **Confidence/uncertainty as the control signal**: EVINCE (arXiv:2408.14575), MACI dual-dial (arXiv:2510.04488), Value-of-Variance (arXiv:2602.07186) all show **tracking disagreement/uncertainty and modulating contentiousness** (diverge early, converge late) + stopping when gains plateau beats fixed-round debate. iMAD (arXiv:2511.11306) triggers debate only when likely to help (−92% tokens, +13.5% accuracy).

## Proven vs contested

**Well-established / safe to build on:**
- Independence is a *precondition*, not optional; visible sequential influence narrows diversity and inflates confidence without improving accuracy (Lorenz 2011; replicated repeatedly; re-derived in LLM-MAD).
- Anchoring / first-speaker / order effects are large and robust (human and LLM).
- Smart aggregation (surprisingly-popular, confidence-weighted, minority-aware) beats plurality/majority voting and plain averaging.
- Structured dissent (devil's advocate / dialectical inquiry / Delphi anonymity) beats unstructured consensus on decision quality.
- For *binary* decisions specifically, voting after discussion can degrade accuracy — aggregate the estimates, not the votes (Becker et al.).
- Diversity is necessary; in LLM councils it must be *engineered* (heterogeneous models/personas/tools), not assumed.

**Contested / nuanced:**
- The diversity *prediction theorem*'s empirical predictiveness (Fontanari group says weak/absent in real data).
- Whether social influence *ever* helps — yes, but only when initial error is large or influence is decentralized; net-negative in the typical case.
- Devil's advocacy vs dialectical inquiry superiority (mixed; both > expert consensus, neither cleanly dominates).
- Whether multi-round debate helps at all without diversity+confidence (often no; sometimes worse than majority vote).

## Wiring into AAB (concrete & high-impact)

The throughline: **AAB currently has members read each other's answers sequentially in round 1 — this is the exact cascade/anchoring/conformity failure mode.** The fix is *independence-then-aggregation*, then *structured* deliberation, then *real* aggregation into the Verdict.

1. **Independent Round 1 (highest leverage, cheap).** Spawn all members on the question **in parallel with NO visibility into each other's responses** (the engine already runs one `runMember` per member — just withhold peers' answers from the round-1 prompt in `build-user-message.ts`). Only from round 2+ do members see a *peer-aggregate* (Delphi-style), never the raw who-said-what thread. This converts AAB from "interacting brainstorming group" (under-produces, conformist) to "nominal group → Delphi" (the proven-superior structure). Directly addresses Lorenz 2011, production blocking, and the LLM conformity findings.

2. **Replace word-count/repetition "consensus" with real aggregation + the Surprisingly-Popular rule.** The orchestrator currently infers consensus from text overlap — that measures *conformity*, not *correctness*, and rewards the very cascade we want to kill. Instead: (a) have each member emit a **structured recommendation + calibrated confidence (0-1) + a meta-prediction** ("what will the other members recommend?") in the JSON contract (`llm-response-schemas.ts`). (b) Compute the **Verdict** by *surprisingly-popular*: surface the option that is more endorsed than members predicted it would be — this elevates the informed minority instead of the loud majority (Prelec, 21-24% error reduction). Fall back to confidence-weighted aggregation. For binary ship/don't decisions, aggregate the *underlying estimates/confidences*, not a vote (Becker crowd-classification result). This single change converts "consensus theater" into measured aggregation.

3. **Engineer diversity + enforce it as a precondition.** Crowd wisdom is void without diversity (Condorcet needs independence + competence; Page needs diversity). Concretely: (a) at panel-assembly time, warn/refuse when personas are too similar or all share one stance; (b) where feasible assign **heterogeneous models** per persona, not just different prompts (arXiv:2604.26561: heterogeneity cut artificial consensus ~25 pts where prompt-diversity alone failed); (c) report a **diversity score** in the brief so the user knows how independent the inputs actually were.

4. **Structured dissent as a first-class round, not an afterthought.** Add a mandatory **red-team / devil's-advocate pass** (ties to lever #3 pre-mortem): after the independent round, assign one member (or a fresh ephemeral agent) to argue *against the emerging leading option*, and require the Verdict to explicitly record the strongest dissent + why it was/wasn't decisive. Use **"Truth/strong-view-last" ordering** in any sequential phase (arXiv:2511.11040, +22%) and have the orchestrator *withhold its own lean* until members commit (Janis: directive leadership is a groupthink antecedent).

5. **Estimate-Talk-Estimate convergence with uncertainty-gated stopping.** Make rounds genuinely Delphi: independent estimate → anonymized aggregate shown → re-estimate. **Track inter-member disagreement/uncertainty** as the orchestrator's control signal (EVINCE/MACI): keep deliberating while disagreement is informative, *stop when it plateaus* (don't burn rounds manufacturing false consensus), and **report residual disagreement and calibrated confidence in the Verdict** rather than hiding it (lever #2 honest confidence). Flag "harmful conformity risk" when a member flips toward the majority without new evidence (arXiv:2606.00820 shows this is detectable and usually wrong).

## Sources (URLs / arXiv IDs)

**Foundational human literature**
- Surowiecki, *The Wisdom of Crowds* (four conditions): https://en.wikipedia.org/wiki/The_Wisdom_of_Crowds
- Galton 1907 ox-weight (via above) — Page Diversity Prediction Theorem.
- Lorenz, Rauhut, Schweitzer, Helbing 2011, "How social influence can undermine the wisdom of crowd effect," PNAS 108(22):9020-9025: https://www.pnas.org/doi/10.1073/pnas.1008636108
- Prelec, Seung, McCoy 2017, "A solution to the single-question crowd wisdom problem" (Surprisingly Popular), Nature 541: https://www.nature.com/articles/nature21054 · explainer: https://news.mit.edu/2017/algorithm-better-wisdom-crowds-0125
- Janis, Groupthink (antecedents/symptoms/prevention): https://en.wikipedia.org/wiki/Groupthink
- Edmondson 1999, "Psychological Safety and Learning Behavior in Work Teams," ASQ: https://journals.sagepub.com/doi/10.2307/2666999
- Delphi method / Estimate-Talk-Estimate: https://en.wikipedia.org/wiki/Delphi_method
- Devil's advocacy vs dialectical inquiry meta-analysis (Schwenk/Schweiger): https://www.sciencedirect.com/science/article/abs/pii/074959789090051A · Lunenburg review: http://www.nationalforum.com/Electronic%20Journal%20Volumes/Lunenburg,%20Fred%20C.%20Devil's%20Advocacy%20&%20Dialectical%20Inquiry%20IJSAID%20V14%20N1%202012.pdf
- Brainwriting / production blocking / nominal groups: https://miro.com/brainstorming/what-is-brainwriting/ · production blocking: https://grokipedia.com/page/production_blocking

**Wisdom-of-crowds / social-influence / aggregation (arXiv)**
- 2104.11300 — Becker, Guilbeault, Smith, "The Crowd Classification Problem" (binary decisions get worse with influence) **[key for AAB]**
- 1008636108→ see Lorenz PNAS above; modeling: 2008.10423, 2007.15508 (Mavrodiev & Schweitzer); 1204.3463
- 2006.12471 — Almaatouq et al., "When social influence promotes the wisdom of crowds" (centralization × initial distribution)
- 1406.7578 — De Polavieja & Madirolas, "Wisdom of the Confident" (low-social-influence subgroup median removes bias)
- 1611.03899 — Mann & Helbing, "Optimal incentives for collective intelligence" (reward accurate minority)
- 2406.07805 — Ristache et al., Asch + Friedkin-Johnsen (few stooges swing crowd MSE 50-200%)
- 2001.10039, 2008.01485 — Nobre/Reia & Fontanari (diversity-prediction-theorem & WoC skeptical)
- 1805.04766 — Almaatouq et al., "Wisdom of the Network" (adaptive networks, PNAS)

**Judgment aggregation / social choice (arXiv)**
- 1607.03307 — Slavkovik, "An Introductory Course to Judgment Aggregation"
- 1502.05888 — Lang, Pigozzi, Slavkovik et al., taxonomy of JA rules (Condorcet-consistency)
- 1401.5863 — Endriss, Grandi, Porello, "Complexity of Judgment Aggregation"
- 1907.09111 — Ivanovska & Slavkovik, "Aggregating Probabilistic Judgments"

**LLM multi-agent debate / deliberation (arXiv) — directly transferable**
- 2601.19921 — "Demystifying Multi-Agent Debate: The Role of Confidence and Diversity" **[key]**
- 2604.26561 — "Preserving Disagreement" / AI Council (architectural heterogeneity vs artificial consensus) **[key]**
- 2606.00820 — "Not All Flips Are Conformity" (harmful conformity 57-77% correct→wrong, predictable) **[key]**
- 2605.01986 — "12 Angry AI Agents" (anchoring = dominant failure; hung juries)
- 2505.19477 — "Judging with Many Minds" (debate amplifies bandwagon/position/verbosity bias)
- 2511.11040 — "Key Decision-Makers in MAD" (Truth-Last ordering +22%; sequence effects)
- 2408.14575 — EVINCE (entropy/mutual-information control of diverge-then-converge)
- 2510.04488 — MACI dual-dial controller (info dial + behavior dial; stop on plateau)
- 2602.07186 — "The Value of Variance" (uncertainty-driven mitigation of debate collapse)
- 2511.11306 — iMAD (trigger debate only when beneficial; −92% tokens, +13.5% acc)
- 2410.12853 — "Diversity of Thought Elicits Stronger Reasoning in MAD"
- 2508.18321 — "LLMs Can't Handle Peer Pressure" (conformity bias scales with model size)
