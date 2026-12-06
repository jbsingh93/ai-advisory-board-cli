# Intelligence-Community Tradecraft & Structured Analytic Techniques (SATs) for AAB

Research subagent #6 — backbone of AAB lever #3 (adversarial red-team / pre-mortem). Also feeds lever #2 (honest confidence/calibration) via Kent's WEP and ICD-203.

## Angle & methods

The U.S. intelligence community has spent 60+ years building *repeatable procedures* to do exactly what AAB's "advisory board" wants to do well: surface alternative hypotheses, expose hidden assumptions, defeat confirmation bias, and state confidence honestly. These are not vibes — they are step-by-step protocols (Heuer's ACH; Heuer & Pherson's 50 SATs; the CIA *Tradecraft Primer*; ODNI's ICD-203 analytic standards; Sherman Kent's calibrated probability language). The IC framing is explicitly about *process discipline over analyst brilliance* — "moving from System 1 (intuitive, bias-prone) to System 2 (deliberate)" thinking. That maps cleanly onto an orchestrated multi-agent CLI: AAB can implement these as deterministic passes around the member discussion rather than hoping personas spontaneously self-critique.

Method here: pulled the primary procedures (ACH 8-step, Key Assumptions Check 4-step, ICD-203 probability bands, Kent's WEP table) plus the contrarian-technique taxonomy. arXiv was secondary and skewed almost entirely to *AI safety red-teaming* (jailbreaks/RL), not analytic SATs — useful as the "adversarial generation" prior but not the procedural backbone; the IC primers are the load-bearing sources.

## Key frameworks & findings

### 1. Analysis of Competing Hypotheses (ACH) — Heuer's flagship procedure
The single most directly portable technique. Eight steps:
1. **Enumerate hypotheses** — brainstorm a *full, mutually-exclusive* set (use diverse analysts; explicitly *do not* pre-pick a "likely" one — that's the confirmation-bias trap).
2. **List evidence & arguments** for/against — include assumptions and *notable absences* of evidence.
3. **Build the matrix** — hypotheses across the top (columns), evidence down the side (rows). Mark each cell **C**onsistent / **I**nconsistent / **N**/A. (Variant scoring: `+`/`-`/`0`, doubled `++`/`--` for strength.)
4. **Refine** — drop non-diagnostic evidence/rows; reconsider or merge hypotheses.
5. **Draw tentative conclusions by seeking DISPROOF** — the core inversion: you rank hypotheses by *inconsistency*, not by support. The hypothesis with the **fewest inconsistencies** is most likely; the one with the most is rejected. "Less consistency implies lower likelihood."
6. **Sensitivity analysis** — how do conclusions change if a key piece of evidence is wrong/deceptive?
7. **Report all hypotheses** — including why alternatives were rejected, with the diagnostic value of key items.
8. **Identify future indicators/milestones** that would confirm or break each judgment.

**Matrix mechanics / "diagnosticity":** you work *across rows* (one evidence item against ALL hypotheses), never *down columns* (one hypothesis against all evidence) — this is what prevents premature commitment. Evidence consistent with *every* hypothesis has **zero diagnosticity** and should be discarded; high-diagnosticity evidence is what discriminates between hypotheses. Strength: fully **auditable** — anyone can trace the reasoning back through the matrix.

**Contested:** Tim van Gelder's 5 critiques — too many low-value discrete judgments; treats evidence/hypotheses as independently consistent (false); flat (non-hierarchical) hypothesis list; can't represent sub-arguments; "disorients analysts at realistic scale." Empirical bias-reduction support is **weaker than its reputation** (Dhami 2019). Takeaway for AAB: use ACH's *structure and disprove-first logic*, keep the matrix small (3-5 hypotheses, top ~6 diagnostic items).

### 2. Key Assumptions Check (KAC) — 4 steps, "most useful at the beginning"
1. Write down the **current analytic line** (the working answer) for all to see.
2. **Articulate every premise** — stated AND unstated — that must hold for that line to be valid.
3. **Challenge each**: why "must" it be true? Does it hold under all conditions? What would break it?
4. **Refine** to the assumptions that *must* be true, and flag the conditions/new info under which each would collapse.
A common practitioner extension tags each assumption **solid / supported-with-caveats / unsupported (vulnerable)** and surfaces the *linchpin* assumptions — the ones whose failure flips the conclusion.

### 3. Contrarian techniques (the red-team family)
- **Devil's Advocacy** — assign someone to build the *strongest possible case against* the consensus judgment. Structural, not personal.
- **Team A / Team B** — two teams independently argue *competing* positions from the same evidence, then debate head-to-head. Used when a major judgment is high-stakes and entrenched.
- **Red Team / Red Hat Analysis** — reason *as the adversary/competitor/market* would (requires modeling the other side's actual incentives & culture, not your own).
- **What-If Analysis** — *assume the surprising event has already happened*; reason backward through plausible causal chains and forward to consequences. (Imaginative, not predictive.)
- **High-Impact/Low-Probability** — take a low-odds but catastrophic/transformative outcome seriously: how *could* it happen, what would the early warning be.
- **Premortem (Klein)** — "the project failed spectacularly — why?" Klein leverages *prospective hindsight* (Mitchell/Russo/Pennington 1989): imagining an outcome as already-occurred boosts ability to name its causes by **~30%**. (Agent #7 owns scenario depth; here it's the lightweight closing red-team pass.)

CIA *Tradecraft Primer* groups all SATs into three buckets: **Diagnostic** (KAC, ACH, Quality-of-Information Check), **Contrarian** (Devil's Advocacy, Team A/B, What-If, High-Impact/Low-Prob), **Imaginative** (brainstorming, alternative futures).

### 4. Quality of Information Check
Systematically re-examine sources: accuracy, completeness, source reliability, and — critically — whether any key input could be **deception or denial**. Flag judgments that rest on a single uncorroborated source.

### 5. Sherman Kent's Words of Estimative Probability (WEP) — calibrated language
Kent's 1964 problem: an informal poll showed analysts read "**probable**" as anywhere from **20% to 95%**. His fix — standardize verbal probability to fixed bands:

| Term | Central | Band |
|---|---|---|
| Certain | 100% | — |
| Almost certain | 93% | ±6% |
| Probable / likely | 75% | ±12% |
| Chances about even | 50% | ±10% |
| Probably not | 30% | ±10% |
| Almost certainly not | 7% | ±5% |
| Impossible | 0% | — |

Kent's "poets vs. mathematicians" tension: analysts resist numbers, but unanchored words destroy meaning. Never formally adopted in his day, but it's the direct ancestor of ICD-203.

### 6. ICD-203 — ODNI analytic standards (the modern codification)
**Standardized likelihood ladder** (analysts must not mix terms across rows, and must not equate to numeric % to imply false precision in the same product):

| Term | Range |
|---|---|
| Almost no chance / remote | 01–05% |
| Very unlikely / highly improbable | 05–20% |
| Unlikely / improbable | 20–45% |
| Roughly even chance | 45–55% |
| Likely / probable | 55–80% |
| Very likely / highly probable | 80–95% |
| Almost certain / nearly certain | 95–99% |

**The critical distinction (huge for AAB lever #2):** *likelihood ≠ confidence.* Likelihood = probability the event happens. **Confidence (high/moderate/low)** = how much you trust the *evidentiary base and reasoning* behind that probability (source quantity/quality, corroboration, assumption load). ICD-203 forbids combining a confidence level and a likelihood in the **same sentence** — because "70% likely" and "I'm 70% confident in my reasoning" are different claims that get conflated. (Honestly noted: even the IC struggles to keep these apart in practice — but the *discipline of separating them* is the value.)

**The nine analytic tradecraft standards** an IC product must meet (paraphrased): (1) properly describes **source quality & credibility**; (2) properly **expresses uncertainty**; (3) **distinguishes underlying intelligence from analyst assumptions/judgments**; (4) **incorporates analysis of alternatives**; (5) demonstrates customer **relevance**; (6) uses **clear, logical argumentation**; (7) explains **change to / consistency of** prior judgments; (8) makes **accurate, well-calibrated judgments**; (9) uses effective **visual information**. Plus five umbrella standards: objective, independent of political consideration, timely, based on all available sources, exhibits tradecraft.

## Proven vs contested
- **Proven / robust:** Kent's WEP + ICD-203 calibrated bands (the #1 lowest-risk, highest-clarity import — fixes the "probable means anything" problem). KAC's value as a cheap pre-analysis pass is widely endorsed. Premortem's ~30% effect has a real (if old) empirical basis. The *disprove-first* logic of ACH is sound information-theory.
- **Contested / overclaimed:** ACH's actual bias-*reduction* is empirically thin (Dhami 2019; van Gelder's 5 critiques). SATs broadly are praised but under-tested in controlled studies — they improve *transparency and auditability* more reliably than they improve *accuracy*. The IC's own likelihood/confidence separation is honored more in the breach. arXiv "red-teaming" literature is almost all about LLM jailbreaks, not analytic dissent — don't over-import its framing into a *business-decision* red team.
- **Design implication:** sell these to users as **process discipline / auditability**, not as a magic accuracy boost. Keep matrices small or they "disorient."

## Wiring into AAB (concrete)

1. **ACH as a multi-member hypothesis-scoring pass.** New orchestrator stage *after* round 1: extract the 3-5 competing answers ("hypotheses") that emerged across members, plus the ~6 most-cited pieces of evidence/arguments. Build a C/I/N matrix where each **member independently scores each evidence×hypothesis cell** (this is the IC "where do analysts disagree" step — disagreement is signal). Rank hypotheses by **fewest inconsistencies**, not most support. Render the matrix in the verdict + Web UI (it's inherently auditable, which is AAB's brand). Drop zero-diagnosticity rows automatically.

2. **Key Assumptions Check before the Verdict.** A cheap one-shot orchestrator call (fits AAB's fast/Haiku model, `maxTurns:1`, no persona — exactly like the existing gate): take the draft Board Verdict, extract its premises (stated + unstated), tag each **solid / caveated / unsupported**, and flag the **linchpin assumption(s)** whose failure flips the verdict. Surface these as a "This verdict depends on:" block. Slots in right where `continueDiscussion`'s pre-round gate already lives architecturally.

3. **A dedicated Red-Team / Devil's-Advocate board member role.** A persona whose system prompt is *structurally adversarial*: its only job is the strongest case *against* the emerging consensus + a premortem ("it's 12 months later, this decision failed — list the top 5 reasons"). Two safeguards: (a) it must run *after* other members so it has a consensus to attack; (b) its dissent is preserved verbatim in the verdict even if outvoted (ICD-203: alternatives must be reported, not buried). This is the cleanest fit to the existing `.claude/agents/<slug>.md` member model.

4. **WEP/ICD-203 standardized confidence language across all outputs.** Replace free-text confidence with the **7-term likelihood ladder** (almost no chance → almost certain, with % bands shown on hover/UI) AND a **separate** confidence rubric (high/moderate/low based on source quality, member agreement, assumption load). Enforce the ICD-203 rule: never collapse likelihood and confidence into one number. Add both to the zod contract (`src/core/parsing/llm-response-schemas.ts`) so members *must* emit a banded likelihood + a confidence level — this directly powers lever #2 (honest calibration) and makes outputs comparable across discussions.

5. **(Lighter) Quality-of-Information / source flag.** When a verdict leans on a single member or a single unverified claim, auto-flag it ("low corroboration") — a one-line check that maps to ICD-203 standard #1 and feeds the confidence rubric in #4.

## Sources
- Heuer, *Psychology of Intelligence Analysis* (CIA CSI): https://archive.org/details/PsychologyOfIntelligenceAnalysis
- ACH method + matrix + diagnosticity + van Gelder critiques: https://en.wikipedia.org/wiki/Analysis_of_competing_hypotheses
- ACH worked example (+/-/0 scoring): https://kravensecurity.com/analysis-of-competing-hypotheses/
- Dhami et al., empirical critique of ACH (2019): https://onlinelibrary.wiley.com/doi/full/10.1002/acp.3550
- Heuer & Pherson, *Structured Analytic Techniques* (50 techniques; book): https://www.amazon.com/Structured-Analytic-Techniques-Intelligence-Analysis/dp/1608710181
- SAT procedural notes (KAC, ACH 9-step, contrarian set): https://warnerchad.medium.com/structured-analytic-techniques-for-intelligence-analysis-notes-f11c9a8c934c
- CIA *A Tradecraft Primer* (diagnostic/contrarian/imaginative; KAC 4-step): https://www.cia.gov/resources/csi/static/Tradecraft-Primer-apr09.pdf (mirror: https://www.stat.berkeley.edu/~aldous/157/Papers/Tradecraft%20Primer-apr09.pdf)
- DIA *Tradecraft Primer* (Basic SATs): https://www.dia.mil/FOIA/FOIA-Electronic-Reading-Room/FileId/161442/
- ICD-203 Analytic Standards (ODNI): https://www.intelligence.gov/assets/documents/intelligence-community-directives/ICD_203.pdf
- ICD-203 consumable reference (likelihood bands, confidence rule): https://github.com/wesinator/ICD203-intel-analysis
- ICD-203 chapter (nine standards): https://psu.pb.unizin.org/hls476/chapter/intelligence-community-directive-203/
- Likelihood-vs-confidence "distinction without a difference?" (Friedman et al., Intelligence & National Security 2024): https://www.tandfonline.com/doi/abs/10.1080/02684527.2023.2276582
- Sherman Kent, *Words of Estimative Probability* (CIA CSI): https://www.cia.gov/resources/csi/static/Words-of-Estimative-Probability.pdf
- WEP table & poll anecdote: https://en.wikipedia.org/wiki/Words_of_estimative_probability
- Klein, *Performing a Project Premortem* (HBR; prospective-hindsight +30%): http://homepages.se.edu/cvonbergen/files/2013/01/Performing-a-Project-Premortem.pdf
- arXiv sweep (AI red-teaming, secondary): results/06-sat.json — notably 2503.16431 (OpenAI external red-teaming), 2507.05538 (Red Teaming AI Red Teaming — critiques narrowing of "red team" away from critical-thinking roots), 2509.03728/2605.05682 (PersonaTeaming — persona-driven adversarial generation), 2501.07238 (Microsoft, lessons from 100 GenAI red-teams)
