# Decision-Intelligence Research Program — orchestration plan

**Goal:** ground AAB's "potent decision-intelligence" upgrades in (a) how the world's best
*humans* analyze, reason, and decide, and (b) the scientific + community state-of-the-art on
how *LLMs* can do world-class analysis and decision-making. Every finding must trace to a
concrete wiring opportunity in the product (Board Verdict, real confidence/calibration,
red-team/pre-mortem, closing the loop, quantification, persona reasoning methods).

**Method:** one orchestrator (main agent) + 14 research subagents across distinct, deliberately
non-overlapping angles. Each subagent does deep web research (WebSearch + WebFetch), pulls
papers via the arXiv client (`arxiv/arxiv_query.py`), pulls community signal (Reddit / HN /
X / LinkedIn / LessWrong / forums) where relevant, and writes a full findings file to disk.
The orchestrator then synthesizes everything into `99-SYNTHESIS.md`.

**Tooling:** arXiv client at `arxiv/arxiv_query.py` (stdlib Python, tested). Docs in `arxiv/README.md`.
Raw arXiv pulls land in `arxiv/results/`.

## Agent roster & angles

### Cluster A — How elite humans decide (8 agents) → `human/`
1. **Naturalistic decision-making & expert intuition** — Klein (RPD), Kahneman×Klein adversarial
   collaboration, OODA (Boyd), expertise & deliberate practice, intuition vs analysis. → `human/01-naturalistic-expertise.md`
2. **Behavioral economics, biases & debiasing** — Kahneman/Tversky, System 1/2, prospect theory,
   *Noise*, debiasing techniques, decision hygiene. → `human/02-behavioral-biases-debiasing.md`
3. **Forecasting & calibration** — Tetlock superforecasting, Brier scores, Good Judgment Project,
   base rates, Fermi estimation, Bayesian updating, reference-class forecasting. → `human/03-forecasting-calibration.md`
4. **Formal decision analysis** — decision theory, EV/EU, decision trees, MCDA/AHP, Stanford
   decision analysis (Howard), value of information, influence diagrams. → `human/04-decision-analysis-formal.md`
5. **Elite practitioner frameworks** — Dalio (believability-weighted, principles), Munger (mental
   models, inversion, latticework), Buffett (circle of competence, margin of safety), Bezos
   (one-way/two-way doors, regret minimization, disagree & commit), Grove, Rumelt (good strategy). → `human/05-elite-practitioner-frameworks.md`
6. **Intelligence-community tradecraft / structured analytic techniques** — Heuer (*Psychology of
   Intelligence Analysis*), ACH, key-assumptions check, red teaming, devil's advocacy, what-if
   analysis, structured self-critique. → `human/06-intelligence-sat-redteam.md`
7. **Strategy, systems thinking & scenario planning** — Wack/Shell scenarios, Meadows systems
   thinking & leverage points, second-order thinking, game theory, causal/CLD, pre-mortem (Klein). → `human/07-strategy-systems-scenario.md`
8. **Group deliberation & decision quality** — wisdom of crowds, Delphi, dialectical inquiry,
   groupthink (Janis), dissent, decision quality (SDG/Spetzler 6 elements), how elite boards/
   committees/juries decide. → `human/08-group-deliberation.md`

### Cluster B — How LLMs do world-class analysis & decision-making (5 agents) → `llm/`
9. **LLM reasoning techniques** — CoT, self-consistency, ToT, GoT, ReAct, Reflexion, Self-Refine,
   least-to-most, Self-Discover, step-back, analogical, plan-and-solve, test-time compute. → `llm/09-llm-reasoning-techniques.md`
10. **Multi-agent LLM systems & debate** — multi-agent debate, society of minds, LLM-as-judge,
    mixture-of-agents, role/persona agents, cooperation/competition, orchestration patterns,
    when multi-agent helps vs hurts. → `llm/10-multiagent-debate.md`
11. **LLM calibration, uncertainty & faithfulness** — confidence calibration, verbalized
    uncertainty, "do LLMs know what they know", selective prediction, hallucination mitigation,
    faithful reasoning, self-verification. → `llm/11-llm-calibration-uncertainty.md`
12. **LLM forecasting, judgment & decision benchmarks** — LLMs as forecasters vs superforecasters,
    LLM judgment/decision benchmarks, persona effects on reasoning, LLMs in finance/strategy/
    medicine decisions, evaluation pitfalls. → `llm/12-llm-forecasting-judgment.md`
13. **Prompting & system design for elite analysis** — advanced prompt engineering for reasoning
    and analysis, structured output, eliciting calibrated confidence, debate/critic prompting,
    constitutional/critique-revise, decision-support prompt patterns. → `llm/13-prompting-for-analysis.md`

### Cluster C — Community & practitioner signal (1 agent) → `community/`
14. **Community signal sweep** — Reddit (r/MachineLearning, r/LocalLLaMA, r/decisionmaking,
    r/slatestarcodex), HackerNews, X/Twitter (AI researchers, rationalists), LinkedIn, LessWrong/
    EA forum, on practical LLM reasoning setups AND human decision frameworks that practitioners
    actually swear by. → `community/14-community-signal-sweep.md`

## Output contract for every subagent

Each writes a markdown file with: (1) the angle & methods used; (2) the key
frameworks/findings with specifics (names, papers w/ arXiv IDs, dates, numbers); (3) what is
*proven vs contested*; (4) **direct wiring recommendations for AAB** — concrete, tied to the
product's surfaces; (5) a sources list (papers, posts, threads with URLs). Substance over volume.

## Status
- [x] Infra: dirs, arXiv client (tested), README, this plan.
- [x] 14 subagents dispatched and completed; all findings files written.
- [x] 46 arXiv query digests captured under `arxiv/results/`.
- [x] Synthesis written: `docs/research/99-SYNTHESIS.md` (the keystone — read this).

Caveats recorded: arXiv shared rate-limit saturation late in the run (agents #12/#13 hit
429, backfilled via web); direct Reddit fetch blocked in-environment (agent #14 substituted
HN/blogs/LessWrong); a few IC primary PDFs 403'd (recovered via mirrors).
