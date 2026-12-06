# 04 — Formal / Normative Decision Analysis (the backbone for AAB's Board Verdict)

Research subagent #4. Angle: how professional decision analysts *structure* a decision —
expected value/utility, decision trees & influence diagrams, MCDA / weighted scoring / AHP,
the Stanford School (Ron Howard), the Decision Quality (DQ) framework (Spetzler / SDG),
Value of Information (VoI), sensitivity analysis, cost-benefit. This is the structural
skeleton AAB's synthesized Board Verdict should hang on: **frame → alternatives → criteria →
evaluation → recommendation**, with honesty about uncertainty baked in.

## Angle & methods

Three literatures converge on the same skeleton:

1. **Stanford decision analysis (Howard, 1960s–)** — the normative engine: subjective
   expected utility, the *decision basis* (alternatives, information, preferences), the
   *decision-analysis cycle* (deterministic → probabilistic → informational), and the
   *value of clairvoyance* (= VoI) to decide whether to buy more information before deciding.
2. **Decision Quality (Spetzler/Winter/Meyer, SDG)** — the *practitioner-facing* repackaging
   of Howard's discipline into a 6-element checklist + "weakest link" diagnosis. This is the
   single best off-the-shelf template for a Board Verdict's structure.
3. **MCDA / weighted scoring / AHP** — the mechanics for the *evaluation* step: options ×
   criteria matrices, criterion weights, aggregation into a score. Useful but contested
   (AHP especially) — must be used carefully.

Methods used: arXiv client (4 queries: MCDA/AHP/decision-analysis, VoI/utility/decision-trees,
econ.GN decision-quality, LLM+MCDA), ~6 web searches + 2 deep fetches (DQ Chain mechanics,
Howard cycle, AHP critiques, tornado/VoI, decisions-vs-outcomes).

## Key frameworks & findings

### A. Decision Quality — the 6 elements (the Board Verdict spine)

Spetzler/SDG, *Decision Quality* (Wiley 2016). A quality decision requires **all six**, and
the decision is **only as strong as its weakest link** (chain metaphor):

1. **Appropriate Frame** — solving the *right* problem. Scope, objectives, constraints,
   horizon, stakeholders, and crucially the *decision hierarchy* (what's taken as given /
   policy / decided now). Most decisions fail here, not in the math.
2. **Creative, Doable Alternatives** — generate **4–7 distinct, real** options; avoid the
   "whether-or-not" false dichotomy. No good option → no good decision possible.
3. **Meaningful, Reliable Information** — facts plus **uncertainty expressed as ranges /
   distributions**, not point estimates. Includes base rates and what you *don't* know.
4. **Clear Values & Trade-offs** — explicit objectives, **risk appetite**, and how you trade
   one criterion against another. Surface hidden agendas.
5. **Sound Reasoning** — correct logic: expected value, decision trees, sensitivity analysis,
   real options — connect 1–4 to a choice without bias.
6. **Commitment to Action** — alignment, ownership, resources, triggers. A decision nobody
   executes has zero quality.

**Assessment mechanics:** rubric per link (commonly a 1–5 or 0–100% rating of how "complete"
each link is). **No "100%" target** — the doctrine is *right-size the rigor*: invest effort
where a link is both **weak AND material** to the choice ("DQ lite" checklist for routine
decisions; deep scrutiny only for high-stakes/irreversible). Key creed: **high DQ guarantees a
good *process under uncertainty* — the only thing you control — not a good outcome.**

### B. Good decision ≠ good outcome ("resulting")

Annie Duke's *resulting* = judging a decision by its outcome. Decision×Outcome matrix:
good/good = earned reward; good/bad = bad luck; bad/good = dumb luck; bad/bad = just deserts.
Implication for AAB's "closing the loop" lever: when logging outcomes, separate **decision
quality (process)** from **outcome quality (luck)** so the coach doesn't punish good calls
that drew a bad card.

### C. Stanford / Howard mechanics

- **Decision basis** = the three inputs to any decision: *alternatives*, *information*
  (probabilities on uncertainties), *preferences* (values + risk attitude). The Board Verdict
  should make all three explicit.
- **Decision-analysis cycle (3 passes):**
  - *Deterministic* — build the value model, run **sensitivity analysis** with all
    uncertainties at base values to find which variables actually move the answer (→ tornado).
  - *Probabilistic* — put probability distributions on the variables that matter; compute the
    distribution of value; apply risk attitude (utility curve).
  - *Informational* — compute **value of clairvoyance / VoI**: how much you'd pay to resolve
    an uncertainty *before* deciding. If VoI > cost of getting the info → gather it first.
- **Value of Clairvoyance (= EVPI, expected value of perfect information):**
  `EVPI = E_θ[ max_a U(a,θ) ] − max_a E_θ[ U(a,θ) ]`
  (expected value if you knew the state in advance, minus best you can do now). Always ≥ 0.
  **EVPI is an upper bound on what *any* test/study/clarifying question can be worth.**
  Sample/imperfect info (EVSI) ≤ EVPI. This is the rigorous backbone for AAB's
  clarifying-question gate: ask the user only about uncertainties with high VoI.

### D. Expected value / expected utility

- **EV (risk-neutral):** `EV(a) = Σ_i p_i · v_i`. Choose max-EV option. Fine for repeated,
  modest-stakes decisions.
- **EU (von Neumann–Morgenstern):** `EU(a) = Σ_i p_i · U(v_i)` with a concave `U` for risk
  aversion (e.g., exponential `U(x) = 1 − e^(−x/ρ)`, ρ = risk tolerance). Captures "a
  guaranteed $40k may beat a coin-flip for $0/$100k" — exactly the kind of nuance a board
  should surface. Caveat: real humans violate EU (Allais, prospect theory's S-curve, risk-
  seeking in losses) — descriptive ≠ normative (Belavkin 1405.5860; Echenique et al.
  2102.06331 measure distance-to-EU in real data and find many subjects maximize utility but
  not *expected* utility).

### E. Decision trees & influence diagrams

- **Decision tree** = chance nodes (○, branches = probabilities) + decision nodes (□) +
  terminal payoffs; solve by **backward induction / averaging-out-and-folding-back**.
  Subtree-perfectness theorem (Huntley & Troffaes 1208.1154): only **EU maximization**
  guarantees backward induction is valid for *all* trees — a clean justification for using EV/EU
  as the aggregation rule.
- **Influence diagram** (Howard & Matheson 1981) = compact DAG of chance/decision/value nodes;
  better than trees for many uncertainties (no exponential blow-up). Recent work: complete
  graphical VoI criterion (van Merwijk/Carey/Everitt 2202.11629, AAAI'22); MILP solution
  methods incl. CVaR/risk constraints (Terho/Salo et al. 2601.08460, 2026).
- **LLM-relevant:** *UtilityMax Prompting* (Marom 2603.11583, 2026) reframes an LLM task as an
  influence diagram where the LLM's answer is the sole decision variable and it's told to
  maximize expected utility — improved precision/NDCG on multi-objective tasks across Claude
  Sonnet/GPT/Gemini. Direct precedent for asking AAB's orchestrator to reason as EU-maximizer.

### F. MCDA mechanics (the options × criteria evaluation step)

Standard **weighted-sum / Simple Additive Weighting (SAW):**
`Score(option_j) = Σ_k w_k · n_kj`  where `w_k` = criterion weight (Σw=1), `n_kj` = option j's
**normalized** score on criterion k (normalization is essential — criteria have different
units). Aggregation-type family catalogued step-by-step in Wang & Rangaiah 2509.06388: SAW,
MEW (multiplicative), AHP, ANP, COPRAS, MOORA, WASPAS, TOPSIS (rank by distance to ideal /
anti-ideal). **Different methods can rank the same matrix differently** — pick deliberately.

**AHP (Saaty):** decompose into hierarchy (goal → criteria → alternatives); do **pairwise
comparisons** on a **1–9 scale**; derive weights from the principal eigenvector of the
comparison matrix; check the **Consistency Ratio (CR = CI/RI, flag if > 0.10)**. Strength:
forces structured pairwise judgment, gives a consistency check, handles qualitative criteria.

### G. Sensitivity analysis & tornado diagrams

- **One-way sensitivity / tornado diagram:** vary each input across its plausible range,
  holding others at base; bars sorted by swing magnitude → the "tornado." Identifies the few
  variables that actually control the decision. Directly drives where to spend VoI effort.
- **Decision sensitivity** (does the *recommended option* change?) is the sharper question than
  value sensitivity. Pair tornado (risk sources) with decision-sensitivity (value sources).

## Proven vs contested

**Proven / robust:**
- EU maximization as the *normative* aggregation rule (vNM axioms; subtree-perfectness only
  holds for EU). Backward induction on trees. EVPI as an upper bound on info value.
- The DQ 6-element frame + weakest-link diagnosis — battle-tested at SDG across thousands of
  corporate decisions; the de-facto practitioner standard.
- Tornado/sensitivity analysis to focus attention — uncontroversial and cheap.
- Decision ≠ outcome ("resulting") — widely accepted; foundational for outcome tracking.

**Contested:**
- **AHP is heavily criticized.** (1) **Rank reversal** (Belton & Gear 1983; Dyer 1990): adding
  a new/near-duplicate alternative can flip the ranking of existing ones — violates
  *independence of irrelevant alternatives*. Saaty's school defends it as sometimes legitimate;
  debate unresolved (Maleki & Zahir 2013 review; algorithmic detectors now exist, Borda et al.
  2508.00129 in Scikit-Criteria; rank-reversal still studied in 2025, 2512.11622). (2) The
  **1–9 scale is arbitrary** and near-guarantees inconsistency. (3) Hierarchic decomposition
  can yield arbitrary results. Mitigations: fuzzy-AHP for imprecision (1310.5220), log-least-
  squares for exact weights (Andrecut 1402.1976), α-discounting for inconsistent systems
  (Smarandache 2606.05220). **Takeaway for AAB: prefer transparent weighted-sum (SAW) with
  explicit weights over full AHP**; if pairwise is used, keep it advisory and show the CR.
- **Weights are fragile** generally — small weight changes can change rankings; some argue
  common aggregations (weighted arithmetic/geometric means) fail to give consistent rankings
  and lack a measurement-theoretic basis (Wolfert 2601.19759). → Always show sensitivity to
  weights, never present a single score as truth.
- **EU is descriptively wrong** (prospect theory). For a *normative advisory* tool that's
  acceptable — but the board should name when a human would predictably deviate (loss aversion).

**LLM-as-decision-analyst evidence (emerging, encouraging):**
LLM-assisted AHP/MCDA works as a way to simulate an expert panel and produce *reproducible*
pairwise comparisons & explainable scores (Svoboda & Lande 2402.07404 AHP+GPT-4; Kampourakis
et al. 2512.10487 LLM-simulated expert panel for AHP; participatory TOPSIS w/ GPT-4
2504.21297). These validate AAB's exact pattern (persona panel → structured scoring) but also
inherit the AHP critiques — keep the scoring transparent and sensitivity-tested.

## Wiring into AAB (concrete)

**1. Make the Board Verdict a DQ-structured object.** Have the orchestrator synthesize the
final brief along the six DQ links, in this order, as the canonical schema:
`{ frame, alternatives[], criteria[ {name, weight} ], evaluation (options×criteria matrix),
reasoning (EV/EU + key uncertainties), recommendation, commitment (owner, triggers),
weakest_link }`. Add a **"weakest link" field**: the orchestrator names which of the six is the
binding constraint (e.g., "frame is solid but alternatives are thin — only 2 real options
considered"). This is the single highest-leverage structural change — it turns a wall of
discussion into a normative, auditable decision record and directly serves lever (1).

**2. Options × criteria scoring table (transparent SAW, not AHP).** When ≥2 real alternatives
exist, emit a matrix: rows = alternatives, columns = criteria with explicit weights (Σ=1),
cells = normalized 0–100 scores, plus a weighted total. **Always render a weight-sensitivity
note** ("recommendation is robust unless 'speed' weight drops below ~0.3"). Avoid full AHP/
eigenvector machinery (rank-reversal + 1–9-scale baggage); if you want pairwise input from
personas, keep it advisory and display the consistency ratio. Personas can each propose
weights → orchestrator reconciles (group-AHP / value-of-agreement, Pape 2012.13816, shows how
to flag where more agreement is worth seeking).

**3. Drive the clarifying-question gate with Value of Information.** Reframe the existing
`continueDiscussion` pre-round gate as a VoI gate: the orchestrator should ask the user a
clarifying question **only when resolving that uncertainty could change the recommended
alternative** (decision-sensitivity), and rank candidate questions by rough VoI (EVPI upper-
bounds it). Concretely: run a lightweight "tornado" pass — which unknown, if pinned down, most
changes the verdict? Ask about that one. This stops the gate from burning a round on questions
that don't move the decision, and gives a principled justification for *why* it's asking.

**4. Frame-first opening move.** Before members opine, have the orchestrator do a one-shot
**frame check**: restate the decision, the alternatives space (push for 4–7, flag false
dichotomies), the criteria, and what's being held fixed. Persisting this "frame" object up
front improves every downstream round and catches "wrong problem" failures (the #1 DQ failure
mode). Feeds lever (6): real decision methods in persona reasoning.

**5. EV/EU + ranges in reasoning, and separate decision-quality from outcome at loop-close.**
(a) Instruct personas/orchestrator to express key numbers as **ranges with rough probabilities**
and compute an explicit **expected value** (and flag risk-tolerance effects when stakes are
asymmetric) — levers (2) and (5). (b) For outcome tracking (lever 4), record decision-quality
(was the process sound given what was known?) **separately** from outcome quality (did it work
out?) so the coach scores "resulting"-free — a good decision that drew bad luck is not penalized.

## Sources (URLs / arXiv IDs)

**Decision Quality / Stanford / Howard:**
- Spetzler, Winter, Meyer, *Decision Quality* (Wiley 2016): https://www.wiley.com/en-us/Decision+Quality%3A+Value+Creation+from+Better+Business+Decisions-p-9781119176657 ; chapter excerpt https://www.oreilly.com/library/view/decision-quality/9781119144670/c02.xhtml
- Spetzler — six elements of a good decision (CBS): https://www.cbsnews.com/news/carl-spetzler-the-six-elements-of-a-good-decision/
- Decision Quality Chain (mechanics, weakest-link, rubric): https://umbrex.com/resources/frameworks/strategy-frameworks/decision-quality-chain/
- Ronald A. Howard — Wikipedia: https://en.wikipedia.org/wiki/Ronald_A._Howard ; Stanford DARA: https://dara.stanford.edu/people/ronald-howard ; obituary: https://engineering.stanford.edu/news/ronald-howard-seminal-figure-field-decision-analysis-and-its-ethical-application-and-mentor
- Howard, "Uncertainty about Probability" (Risk Analysis 1988): https://onlinelibrary.wiley.com/doi/abs/10.1111/j.1539-6924.1988.tb01156.x

**Decisions vs outcomes:**
- Annie Duke — "resulting" / decision-outcome matrix: https://maven.com/articles/decision-making-mistake ; https://www.sicartassociates.com/decisions-vs-outcomes/

**AHP & critiques:**
- "Criticisms of the AHP: Why they often make no sense" (Saaty-school rebuttal): https://www.sciencedirect.com/science/article/pii/S0895717707001033
- "On rank reversal in decision analysis": https://www.sciencedirect.com/science/article/pii/S0895717708002860
- Maleki & Zahir, rank-reversal literature review (J. MCDA 2013): https://onlinelibrary.wiley.com/doi/10.1002/mcda.1479
- What is AHP (1000minds, incl. critique summary): https://www.1000minds.com/decision-making/analytic-hierarchy-process-ahp
- Tornado diagram / sensitivity + VoI: https://www.treeage.com/tornado-diagram-sensitivity-analysis/

**arXiv (decision analysis / MCDA / AHP):**
- 2509.06388 — Wang & Rangaiah, aggregation-type MCDM methods step-by-step (SAW/MEW/AHP/ANP/COPRAS/MOORA/WASPAS)
- 2402.07404 — Svoboda & Lande, AHP + GPT-4 automated decision support
- 2512.10487 — Kampourakis et al., LLM-simulated expert panel for AHP (explainable, reproducible pairwise)
- 2504.21297 — participatory TOPSIS + GPT-4 (citizen-preference weighting)
- 2508.00129 — Borda et al., algorithmic detection of rank reversals / transitivity violations (Scikit-Criteria)
- 2512.11622 — On intensity-of-preference rank reversal in AHP (2025)
- 2606.05220 — Smarandache, α-Discounting MCDM (handles inconsistent AHP systems)
- 1310.5220 — Fuzzy AHP for imprecise pairwise judgments
- 1402.1976 — Andrecut, log-least-squares exact AHP/group-AHP priority vector
- 2012.13816 — Pape, "Value of agreement" in group MCDA (flag where more agreement is worth seeking)
- 1508.00879 — qualitative/imprecise-preference MCDA

**arXiv (VoI / utility / trees / influence diagrams):**
- 2202.11629 — van Merwijk, Carey, Everitt, complete graphical VoI criterion (AAAI'22)
- 1302.1535 — myopic VoI in influence diagrams (Dittmer & Jensen)
- 1302.3596 — Poh & Horvitz, graph-theoretic analysis of information value
- 1208.1154 — Huntley & Troffaes, subtree perfectness (only EU-max validates backward induction)
- 1405.5860 — Belavkin, asymmetry of risk & value of information (EU + prospect-theory bridge)
- 2102.06331 — Echenique, Saito, Imai, approximate EU rationalization (distance-to-EU in real data)
- 2601.06405 — Hammond, bounded rationality in truncated decision trees (subjective leaf evals ~ MCTS)
- 2601.08460 — Terho, Oliveira, Salo, Munari, efficient MILP for influence diagrams (incl. CVaR/risk)
- 2603.11583 — Marom, UtilityMax Prompting: LLM task as influence diagram, EU-maximizing answer
