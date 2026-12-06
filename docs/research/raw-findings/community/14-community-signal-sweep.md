# Community & Practitioner Signal Sweep (Agent #14)

Research subagent #14 of a 14-agent decision-intelligence sweep for AAB. Angle: **ground-truth community & practitioner signal** — what serious people actually run for LLM-driven analysis/decisions, and which human decision frameworks practitioners genuinely trust vs. dismiss. Complements the 13 academic agents with opinionated, real-world critique.

## Angle & methods (sources swept)

- **Hacker News** (via `hn.algolia.com` API for comment text; direct item pages rate-limited 429): "Why Do Multi-Agent LLM Systems Fail?", "Ask HN: Are Agents Just Hype?", "More Agents Is All You Need" discussion, premortem/decision-making comment threads, LLM-confidence comment threads.
- **Reddit**: targeted via WebSearch (`r/LocalLLaMA`, `r/LLMDevs`, `r/PromptEngineering`, `r/decisionmaking`, `r/consulting`). **Caveat: direct reddit.com fetch is blocked in this environment and WebSearch site-scoping to reddit returned mostly arXiv/blog spillover** — Reddit-specific quotes are thin; I substituted practitioner blogs + HN comments + LessWrong, which carry the same community signal with attributable quotes.
- **LessWrong / EA-adjacent**: calibration-training retrospectives, forecasting tags.
- **Practitioner blogs / Substack / vendor engineering**: Anthropic engineering blog, Cognition ("Don't Build Multi-Agents"), tianpan.co (LLM calibration in production), Sebastian Sigl (LLM-judge biases), Medium data-science pieces, Jason Collins (Superforecasting review).

Distinct community/practitioner sources cited: **~24** (see Sources). Corroborating arXiv not pulled — community was the priority per brief.

---

## Theme A — practical LLM-for-decisions signal (what works/fails in the wild)

### Multi-agent: the loudest practitioner lesson is "be skeptical, share context, count the tokens"

**Cognition (Devin team), "Don't Build Multi-Agents"** is the canonical contrarian piece and is widely cited:
> "Actions carry implicit decisions, and conflicting decisions carry bad results." Subagents "take actions based on conflicting assumptions that weren't established upfront." Their conclusion: a single agent with **context engineering** ("the #1 job of engineers building AI agents") is more reliable than coordinating multiple agents with partial views. (cognition.com/blog/dont-build-multi-agents)

**Anthropic's own engineering blog** — even as it ships multi-agent — names exactly where it breaks, which is directly relevant to AAB's persona-board design:
> "some domains that require all agents to share the same context or involve many dependencies between agents are not a good fit for multi-agent systems today."
> "LLM agents are not yet great at coordinating and delegating to other agents in real time… the lead agent can't steer subagents, subagents can't coordinate."
> "agents typically use about 4× more tokens than chat interactions, and multi-agent systems use about 15× more tokens than chats… require tasks where the value of the task is high enough to pay."
> Each subagent "needs an objective, an output format, guidance on the tools and sources to use, and clear task boundaries" — vague instructions cause agents to "duplicate work, leave gaps… perform the exact same searches as other agents." (anthropic.com/engineering/multi-agent-research-system)

**HN on "Why Do Multi-Agent LLM Systems Fail?"** — practitioner failure taxonomy:
> "The 'telephone game' problem where supervisors paraphrase sub-agent responses incorrectly." (youraimarketer)
> "Skill bloat is the sneaky one. You add tools over time… then at 30+ tools the agent starts picking wrong ones." / "The scariest one is when a prompt tweak makes your agent stop saying 'I don't know' and start confidently making things up." (anupsing_ai)
> "context poisoning (hallucinations that compound)" + "lost-in-middle accuracy drops of 10-40% for buried information." (anupsing_ai)

**HN "Are Agents Just Hype?"** — net read is *force-multiplier, not autonomy*:
> "Most 'agent frameworks' are just workflow builders with LLMs as a node." (lunarcave)
> "coding agents are incredibly useful tools and I use them extensively" but "you can't currently use them to write production code without a human in the loop." (post_below)
> "massively expand the impact of senior developers that can use them effectively." (rcarmo)

### Debate vs. repeated sampling: the killer practitioner-relevant nuance

On the "More Agents Is All You Need" HN thread, the top critique is that **simple repeated sampling + majority vote rivals elaborate debate**:
> the paper "essentially disproves the whole idea of multi-agent setups like Chain-of-thought and LLM-Debate, because the paper's method simply runs the same query multiple times on the same LLM, without any context shared across queries… run a similarity algorithm on the answers and pick the most common answer." (HN id 39955725)

And critically for round count: recent debate research finds **more debate rounds can HURT**:
> "increasing the number of debate rounds decreases performance, contradicting the expected benefits of self-refinement" (Voting or Consensus?, arXiv 2502.19130, surfaced in community discussion). Self-consistency gains are real (GSM8K +17.9%, AQuA +12.2%) but come from *sampling diversity*, not from agents talking each other into agreement.

### Confidence/calibration: the strongest, most actionable practitioner consensus in this sweep

**"Asking your LLM 'are you sure?' is a terrible idea"** (Medium / Data Science Collective):
> "an LLM's self-reported confidence is profoundly unreliable and poorly calibrated."
> "GPT-4 assigned its highest possible confidence score to a staggering 87% of its responses, including many that were factually wrong."
> Recommendation: **"Reject Verbalized Confidence Entirely"**; instead use *consistency checking* — "a model that truly 'knows' an answer should provide it consistently… measure semantic agreement" — plus "Embrace 'I Don't Know'" and "Mandate a Human in the Loop."

**LLM calibration in production** (tianpan.co):
> "Most production LLMs are not well-calibrated. They're overconfident." ECE "between 0.05 and 0.20"; a model claiming 90% may be right "only 70-85% of the time"; "models tend to be most overconfident on the outputs where they're wrong."
> **System prompts don't fix it**: asking models to "be more calibrated" produces "more hedged-sounding language" but "doesn't improve the correlation between expressed confidence and actual accuracy."
> What works: temperature scaling (needs logits), post-hoc Platt/isotonic mapping of verbalized scores, and — API-friendly — **"Multi-prompt aggregation… Disagreement across prompt variants is a reliable low-confidence signal."**
> **The multi-agent compounding bomb (directly relevant to AAB):** "Three agents chained at 90% stated confidence with 0.15 ECE: actual accuracy drops to roughly 42%."

**LLM-as-judge biases** (Sebastian Sigl; corroborated by mbrenndoerfer, FutureAGI, Comet) — if AAB's orchestrator judges/ranks member output, these are the failure modes:
- **Position bias**: slot-A wins ~10-15 pts above chance on close calls → *fix: run both orders, only count consistent verdicts.*
- **Verbosity bias**: longer answers rated higher → *fix: explicitly instruct "penalize unnecessary verbosity."*
- **Self-enhancement bias**: models prefer their own family's output → *fix: cross-family judge where possible.*
- **Authority bias**: undue credit to (even fabricated) citations → *fix: reference-guided checking against provided sources.*
- **Calibration drift / moderation bias** → *fix: human-in-loop recalibration against real preference data.*

### Calibration training works for humans too (LessWrong)

> "75% of my 80% assessments (n=63), or 56% of my 60% assessments (n=101), were correct" after ~500 questions; **"immediate feedback… feels crucial."** Surprises: the >90% band is genuinely hard ("I really don't think I'm well calibrated in the >90% region"); blindly applying formulas backfires ("applying a bogus method and getting anchored on a bogus number"); a personal "default 2/3 estimate" tell that "results in wrong predictions more often than 1/3 of the time." (lesswrong.com/.../takeaways-from-calibration-training). General community claim: "80% of people achieve perfect calibration (on trivia) after just a few hours of training."

---

## Theme B — human frameworks practitioners trust vs. dismiss

### Trusted

**Premortem (Gary Klein)** — near-universally praised by practitioners as the highest-ROI debiasing tool:
> "It's difficult to overstate how valuable this tool is. It also gamifies what can be considered negative thinking or nay-saying." (HN commenter)
> The mechanism practitioners value: "Team members will articulate risks they have privately suspected but would not raise in a normal planning meeting." Empirically, "Pro/Cons generation, Cons only generation and the PreMortem technique all reliably reduced confidence levels more than baseline." Implementation note practitioners stress: **run it with the executing team, not the sponsoring execs in the room.**

**Decision quality ≠ outcome quality ("resulting") / Thinking in Bets (Annie Duke)** — widely cited, recommended even to engineers:
> "approaches probabilistic thinking systematically" — and a pragmatic tip: the interview gives "60% of the benefit" if the book is too long. (HN)
> Core idea practitioners keep: "binding your assessment of decision quality to outcomes… will stop you from analyzing decisions that precede positive outcomes."

**Base rates / outside view / calibration (Superforecasting, Tetlock)** — the techniques (not the personality labels) are endorsed:
> "granularity predicts accuracy" (superforecasters meaningfully distinguish 63% vs 65%); GJP's "decisive victory… IARPA dropped the other teams." Community shorthand: "Everything has a base rate."

**Expected value** — trusted *but with pragmatism caveats* (80,000 Hours):
> "Making explicit estimates of expected value is sometimes useful, but it's often better to look for useful rules of thumb and robust arguments, or even use gut intuitions… Practical decision making should use whatever methods work."

### Dismissed / heavily caveated

**SWOT analysis** — the most-derided "framework" among consultants:
> "SWOT results are often a long list of items without hierarchy or external validation, and the go-forward is usually driven by the strongest voice in the room." / "without a strategic framework up-front, a SWOT can become just another check-box exercise." (Inc. / ClearPoint / CI Alliance). Verdict: not wrong, but inert without a decision frame on top.

**Thinking in Bets — the critiques** practitioners voice:
> central insight is "stretched across a book-length treatment… repeating the same core point"; poker metaphors "strain" on decisions with "genuine moral dimensions… not reducible to probability estimates"; and the advice is "easier to articulate than to implement."

**Superforecasting — the soft spots:**
> some traits are "a bit fluffy" — "growth mindset" and "grit" just mean "they work hard and try to improve"; Tetlock "doesn't really put his claim to the test by comparing all approaches."

---

## Notable dissent & contrarian takes

1. **"Don't build multi-agents at all"** (Cognition) directly contradicts the multi-agent-bull camp (cosine.sh "You Should Build Multi-Agents"). The honest synthesis practitioners land on: multi-agent wins for *parallel, independent, read-heavy* work; single-agent + context engineering wins when sub-tasks *share assumptions and dependencies* — which a deliberative board discussion largely does.
2. **Debate may add nothing over sampling**, and **more rounds can degrade quality** — a direct shot at "run more discussion rounds = better" intuition.
3. **Verbalized confidence is worse than useless** — the dominant practitioner position is to reject it and infer confidence from *consistency/agreement across samples or personas*, not from the model's self-rating.
4. **Frameworks are theater without a decision frame and a feedback loop** — SWOT/pros-cons lists, and even premortems, only pay off when tied to (a) a concrete recommendation and (b) tracked outcomes/calibration over time.

---

## Wiring into AAB (grounded in real practitioner experience)

1. **Derive confidence from cross-persona/cross-sample agreement, never from a self-rated number.** The single strongest, most repeated practitioner finding. AAB should compute the Board Verdict's confidence from *how much members independently converge* (and flag "Disagreement across variants is a reliable low-confidence signal"). Show an honest band, and surface "I don't know" / abstention when members diverge — not a fabricated 0-100. Counters the "GPT-4 = 87% high-confidence even when wrong" failure.

2. **Display the confidence-compounding warning, and don't over-chain.** Three 90%-confident personas chained ≈ 42% real accuracy. The Board brief should report verdict confidence conservatively and AAB should **cap discussion rounds** (community evidence: more debate rounds *reduce* quality; gains come from sampling diversity, not more talking). Tie this to AAB's existing `maxTurns` and clarification-gate logic.

3. **Build the orchestrator/judge against the 5 known judge biases.** When the orchestrator ranks or summarizes members: randomize/rotate member order (position bias), instruct it to penalize verbosity, prefer reference-grounded claims over confident-sounding unsourced ones (authority bias), and — for any future "best answer" selection — be aware of self-preference. This makes AAB's consensus step demonstrably more trustworthy.

4. **Make the premortem/red-team a first-class, gamified board move.** Practitioners rate premortem as the top debiasing tool *because it gives permission to voice suppressed risks*. AAB's red-team/pre-mortem lever should literally prompt members: "Assume this decision failed badly in 90 days — what killed it?" and assign rough probabilities to each failure mode. This is cheap, high-trust, and matches lever (3).

5. **Close the loop with a calibration ledger.** The human-calibration evidence (immediate feedback + ~500 logged predictions → real calibration) maps onto AAB's "closing the loop" lever (4): log each verdict's confidence + date, let the user resolve outcomes, and show the board's *running calibration curve* ("your boards' 80%-confidence calls came true 72% of the time"). This is what turns AAB from advice-theater into a system practitioners would actually trust — and it directly answers the "frameworks are theater without a feedback loop" critique.

---

## Sources (URLs)

- Cognition, "Don't Build Multi-Agents" — https://cognition.com/blog/dont-build-multi-agents
- Anthropic Engineering, "How we built our multi-agent research system" — https://www.anthropic.com/engineering/multi-agent-research-system
- HN, "Why Do Multi-Agent LLM Systems Fail?" — https://news.ycombinator.com/item?id=44375012
- HN, "Ask HN: Are Agents Just Hype?" — https://news.ycombinator.com/item?id=45932160
- HN, "More Agents Is All You Need" discussion — https://news.ycombinator.com/item?id=39955725
- HN, "LLM models are not ready for orchestrating many agents" — https://news.ycombinator.com/item?id=48163477
- HN, "The current hype around autonomous agents, and what actually works in production" — https://news.ycombinator.com/item?id=44623207
- "The Illusion of Confidence: Why Asking Your LLM 'Are You Sure?' Is a Terrible Idea" (Medium) — https://medium.com/data-science-collective/the-illusion-of-confidence-why-asking-your-llm-are-you-sure-is-a-terrible-idea-84eb5859fc26
- "Your Model Is Most Wrong When It Sounds Most Sure: LLM Calibration in Production" (tianpan.co) — https://tianpan.co/blog/2026-04-20-llm-calibration-production-overconfidence
- Sebastian Sigl, "The 5 Biases That Can Silently Kill Your LLM Evaluations" — https://www.sebastiansigl.com/blog/llm-judge-biases-and-how-to-fix-them/
- Michael Brenndoerfer, "Position Bias in LLM Judges" — https://mbrenndoerfer.com/writing/position-bias-in-llm-judges
- FutureAGI, "LLM-Judge Bias Mitigation (2026)" — https://futureagi.com/blog/evaluating-llm-judge-bias-mitigation-2026/
- Comet, "LLM-as-a-Judge: Reliable, Scalable Evaluation" — https://www.comet.com/site/blog/llm-as-a-judge/
- LessWrong, "Takeaways from calibration training" — https://www.lesswrong.com/posts/oRTzrjJDss6twSnBD/takeaways-from-calibration-training
- LessWrong, "Calibration" (concept) — https://www.lesswrong.com/w/calibration
- Gary Klein / Veinott et al., "Evaluating the Effectiveness of the PreMortem Technique" — https://idl.iscram.org/files/veinott/2010/1049_Veinott_etal2010.pdf
- Gary Klein, premortem method — https://www.gary-klein.com/premortem
- Jason Collins, review of Tetlock & Gardner's "Superforecasting" — https://blog.jcx.au/posts/tetlock-and-gardners-superforecasting-the-art-and-science-of-prediction
- Cultivate Labs, "Superforecasting — Everything has a base rate" — https://www.cultivatelabs.com/posts/superforecasting-everything-has-a-base-rate
- "Thinking in Bets" (Annie Duke) review/critique — https://winchellhouse.com/2026/04/16/book-review-thinking-in-bets-by-annie-duke/
- 80,000 Hours, "Expected value" — https://80000hours.org/articles/expected-value/
- Inc. / Andrea Olson, "Why Your SWOT Analysis Is Probably Useless" — https://www.inc.com/andrea-olson/why-your-swot-analysis-is-probably-useless.html
- ClearPoint Strategy, "Why Your SWOT Analysis Is Probably Useless" — https://www.clearpointstrategy.com/blog/swot-analysis-technology
- "Voting or Consensus? Decision-Making in Multi-Agent Debate" (arXiv 2502.19130, surfaced via community) — https://arxiv.org/html/2502.19130v4
