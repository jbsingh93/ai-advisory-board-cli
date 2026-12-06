/**
 * Board Verdict synthesis (Phase 9 Gap 1 — DECISION_INTELLIGENCE.md §3.4).
 *
 * The headline artifact: a Decision-Quality-structured synthesis that FORCES a
 * recommendation + confidence (defeats the "balanced mush" integration-boldness
 * failure). Runs on the verdict model (Opus) with extended thinking at the
 * configured effort — the genuine multi-step step, not the one-shot haiku that
 * `summarize.ts` uses.
 *
 * Quote-first MoA: the prompt feeds each member's FULL response (not a vote) +
 * the Gap-2 aggregation + the frame + the red-team pre-mortem, and asks the
 * model to synthesize over the rationales. Confidence is taken from the
 * aggregation (dispersion-based), NOT the model's self-report — we overwrite it
 * after parsing so a confident-looking trace can't inflate the number.
 *
 * Never throws — a flaky call degrades to a deterministic fallback built from
 * the aggregation + pre-mortem.
 */
import { runClaude, extractText } from '../../llm/claude-code-runner.js';
import { logger } from '../logger.js';
import { nowIso } from '../utils.js';
import { safeParseJSONWithSchema } from '../parsing/safe-json.js';
import { boardVerdictPayloadSchema } from '../parsing/llm-response-schemas.js';
import { pickThinking } from './thinking.js';
import { logDiscussionUsage } from './usage-log.js';
import type {
  AggregationResult,
  AppSettings,
  BoardVerdict,
  Discussion,
  DiscussionFrame,
  PreMortem,
  Response,
  StorageService,
} from '../../storage/types.js';

export interface GenerateVerdictOptions {
  discussion: Discussion;
  aggregation: AggregationResult;
  frame?: DiscussionFrame;
  preMortem?: PreMortem;
  settings: AppSettings;
  signal?: AbortSignal;
  storage?: StorageService;
  discussionId?: string;
}

const PER_RESPONSE_CAP = 4000;

export async function generateVerdict(opts: GenerateVerdictOptions): Promise<BoardVerdict> {
  const responses = latestResponsePerMember(opts.discussion);
  const prompt = buildVerdictPrompt(opts, responses);
  const dial = pickThinking({ role: 'verdict', settings: opts.settings, doorType: opts.frame?.doorType });

  try {
    const result = await runClaude({
      prompt,
      model: dial.model,
      thinking: dial.thinking,
      effort: dial.effort,
      allowedTools: [],
      maxTurns: 1,
      maxBudgetUsd: opts.settings.perCallBudgetUsd,
      signal: opts.signal,
      timeoutMs: 300_000,
    });
    if (opts.storage) {
      logDiscussionUsage(opts.storage, {
        discussionId: opts.discussionId,
        operationType: 'verdict',
        model: typeof dial.model === 'string' ? dial.model : 'opus',
        usage: result.json?.usage,
        costUsd: result.json?.cost_usd ?? 0,
      });
    }
    const parsed = safeParseJSONWithSchema(extractText(result), boardVerdictPayloadSchema);
    if (parsed.success) {
      return finalizeVerdict(parsed.data, opts);
    }
    logger.warn(`[verdict] parse failed (${parsed.success ? '' : parsed.error}); using deterministic fallback.`);
  } catch (error) {
    logger.warn('[verdict] call failed; using deterministic fallback:', error);
  }
  return deterministicVerdict(opts);
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

function buildVerdictPrompt(opts: GenerateVerdictOptions, responses: Response[]): string {
  const decision = opts.frame?.decision?.trim() || opts.discussion.question.trim();
  const agg = opts.aggregation;

  const memberBlocks = responses
    .map((r) => {
      const sd = r.structuredData;
      const meta: string[] = [];
      if (sd?.recommendation) meta.push(`recommendation: ${sd.recommendation}`);
      if (typeof sd?.probability === 'number') meta.push(`probability: ${sd.probability}`);
      if (sd?.referenceClass) meta.push(`reference class: ${sd.referenceClass}`);
      const body = r.content.length > PER_RESPONSE_CAP ? `${r.content.slice(0, PER_RESPONSE_CAP)} […]` : r.content;
      return `### ${r.memberName}${meta.length ? ` (${meta.join(' · ')})` : ''}\n${body}`;
    })
    .join('\n\n');

  const aggLines = [
    `- Panel probability (dispersion-based, NOT self-report): ${agg.panelProbability}% (${agg.verbalBand})`,
    `- Dispersion across members: ${agg.dispersion}`,
    `- Winning stance: ${agg.winningStance || '(none — board did not converge)'}`,
    agg.surprisinglyPopularStance ? `- Surprisingly-popular stance: ${agg.surprisinglyPopularStance}` : '',
    agg.lowConfidenceFlag ? '- WARNING: the panel is CONFIDENT BUT SPLIT — high mean, high dispersion. Do not present false certainty.' : '',
    agg.clusters.length ? `- Stance clusters: ${agg.clusters.map((c) => `${c.label} [${c.memberNames.join(', ')}]`).join(' | ')}` : '',
    agg.dissenters.length ? `- Dissenters: ${agg.dissenters.join(', ')}` : '',
  ].filter(Boolean);

  const lines: string[] = [
    'You are the chair synthesizing an advisory board into a single decision brief. Your job is to make the call — not to summarize. Synthesize over the members\' rationales; do not tally votes.',
    '',
    '## The decision',
    `"${decision}"`,
  ];
  if (opts.frame) {
    lines.push(
      '',
      '## Frame',
      `- Reversibility: ${opts.frame.doorType} door`,
      `- Domain: ${opts.frame.domainValidity} (discount confidence in a wicked domain)`,
      opts.frame.alternatives.length ? `- Options on the table: ${opts.frame.alternatives.join('; ')}` : '',
      opts.frame.criteria.length ? `- Criteria that matter: ${opts.frame.criteria.join('; ')}` : '',
    );
  }
  lines.push('', '## Calibrated aggregation (use this for confidence — do NOT invent your own number)', ...aggLines);
  if (opts.preMortem) {
    const pm = opts.preMortem;
    lines.push('', '## Red-team pre-mortem (independent — preserve its force even where you disagree)');
    if (pm.strongestCounterCase) lines.push(`- Strongest case against: ${pm.strongestCounterCase}`);
    for (const f of pm.failureModes.slice(0, 6)) {
      lines.push(`- Failure mode: ${f.mode}${f.mitigation ? ` → mitigation: ${f.mitigation}` : ''}${f.earlyWarningSignpost ? ` (signpost: ${f.earlyWarningSignpost})` : ''}`);
    }
    for (const a of pm.keyAssumptions.filter((x) => x.status === 'unsupported')) {
      lines.push(`- UNSUPPORTED assumption: ${a.assumption}`);
    }
  }
  lines.push(
    '',
    '## The board',
    memberBlocks || '(no responses)',
    '',
    '## What to produce',
    'A decision brief that makes one clear call and is honest about its confidence and its weakest link.',
    '- recommendation: the call, in one sentence (diagnosis → policy → action). Never leave this empty; if the board split, still commit to the best-supported call and let the confidence reflect the split.',
    '- rationale: why this call, grounded in the members\' strongest reasoning.',
    '- alternatives: each real option with the single thing that would have to be true to choose it instead ("whatMustBeTrue").',
    '- dissent: the dissenting positions worth preserving, with who held them and whether they survive scrutiny (survivedCrossExam).',
    '- whatWouldChangeThis: the falsification signals to watch (1-5).',
    '- weakestLink: the weakest element of this decision — one of frame / alternatives / information / values / reasoning / commitment — plus a one-line note.',
    '- commitment: the trigger(s) that should prompt action or review; owner if discernible.',
    '- decisionQualitySelfRating (0-100): the quality of the PROCESS behind this call, not a bet on the outcome.',
    '- evaluation (optional): an options×criteria scoring table if it sharpens the call.',
    '',
    '## Output contract',
    'Return ONLY a raw JSON object — no fences, no commentary. Start with `{`, end with `}`.',
    '',
    '{',
    '  "recommendation": "…",',
    '  "rationale": "…",',
    '  "alternatives": [{ "label": "…", "whatMustBeTrue": "…" }],',
    '  "dissent": [{ "memberName": "…", "position": "…", "grounds": "…", "survivedCrossExam": false }],',
    '  "whatWouldChangeThis": ["…"],',
    '  "weakestLink": { "element": "information", "note": "…" },',
    '  "commitment": { "owner": "…", "triggers": ["…"] },',
    '  "decisionQualitySelfRating": 70,',
    '  "evaluation": { "criteria": [{ "name": "…", "weight": 0.3 }], "matrix": [[1,2]], "weightedTotals": { "Option A": 0.7 }, "weightSensitivityNote": "…" }',
    '}',
    '',
    'Before returning, verify the recommendation survives the strongest dissent and the pre-mortem\'s unsupported assumptions. If it does not, lower the confidence basis you rely on or change the call — do not overstate.',
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Finalize (parsed → BoardVerdict, with confidence forced from aggregation)
// ---------------------------------------------------------------------------

function finalizeVerdict(parsed: Record<string, unknown>, opts: GenerateVerdictOptions): BoardVerdict {
  const agg = opts.aggregation;
  const frame = opts.frame;

  const recommendation =
    str(parsed.recommendation) ||
    agg.winningStance ||
    agg.surprisinglyPopularStance ||
    'The board did not converge on a single recommendation.';

  const alternatives = Array.isArray(parsed.alternatives)
    ? parsed.alternatives
        .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object')
        .map((a) => ({ label: str(a.label), whatMustBeTrue: str(a.whatMustBeTrue) }))
        .filter((a) => a.label.length > 0)
    : [];

  const dissent = Array.isArray(parsed.dissent)
    ? parsed.dissent
        .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
        .map((d) => ({
          memberName: str(d.memberName),
          position: str(d.position),
          grounds: str(d.grounds),
          survivedCrossExam: d.survivedCrossExam === true,
        }))
        .filter((d) => d.memberName.length > 0 || d.position.length > 0)
    : synthesizeDissent(agg);

  // Pre-mortem: the grounded red-team output wins; fall back to whatever the
  // verdict model emitted under `premortem.failureModes`.
  const premortem = opts.preMortem
    ? { failureModes: opts.preMortem.failureModes }
    : { failureModes: extractFailureModes(parsed.premortem) };

  const whatWouldChangeThis = asStringArray(parsed.whatWouldChangeThis);

  return {
    frameEcho: {
      decision: frame?.decision || opts.discussion.question,
      doorType: frame?.doorType ?? 'two-way',
      domainValidity: frame?.domainValidity ?? 'wicked',
    },
    recommendation,
    rationale: str(parsed.rationale),
    alternatives,
    evaluation: extractEvaluation(parsed.evaluation),
    // Confidence is authoritative from Gap-2 aggregation — never the self-report.
    confidence: buildConfidence(agg),
    dissent,
    premortem,
    scenarios: extractScenarios(parsed.scenarios),
    whatWouldChangeThis: whatWouldChangeThis.length > 0 ? whatWouldChangeThis : fallbackSignals(opts),
    verifiedClaims: optionalStringArray(parsed.verifiedClaims),
    unverifiedClaims: optionalStringArray(parsed.unverifiedClaims),
    commitment: extractCommitment(parsed.commitment),
    weakestLink: extractWeakestLink(parsed.weakestLink, agg),
    decisionQualitySelfRating: clampNumber(parsed.decisionQualitySelfRating, 0, 100, 50),
    generatedAt: nowIso(),
  };
}

/** Deterministic verdict from the aggregation + pre-mortem when the LLM fails. */
export function deterministicVerdict(opts: GenerateVerdictOptions): BoardVerdict {
  const agg = opts.aggregation;
  const frame = opts.frame;
  return {
    frameEcho: {
      decision: frame?.decision || opts.discussion.question,
      doorType: frame?.doorType ?? 'two-way',
      domainValidity: frame?.domainValidity ?? 'wicked',
    },
    recommendation: agg.winningStance || agg.surprisinglyPopularStance || 'The board did not converge on a single recommendation.',
    rationale:
      agg.winningStance
        ? `Synthesized from the panel: the largest stance was "${agg.winningStance}" at a dispersion-adjusted ${agg.panelProbability}% (${agg.verbalBand}).`
        : 'Verdict synthesis was unavailable; this is a deterministic fallback from the panel aggregation.',
    alternatives: agg.clusters
      .filter((cl) => cl.label !== agg.winningStance)
      .map((cl) => ({ label: cl.label, whatMustBeTrue: cl.representativeStance })),
    confidence: buildConfidence(agg),
    dissent: synthesizeDissent(agg),
    premortem: { failureModes: opts.preMortem?.failureModes ?? [] },
    whatWouldChangeThis: fallbackSignals(opts),
    commitment: { triggers: [] },
    weakestLink: extractWeakestLink(undefined, agg),
    decisionQualitySelfRating: agg.lowConfidenceFlag ? 40 : 55,
    generatedAt: nowIso(),
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildConfidence(agg: AggregationResult): BoardVerdict['confidence'] {
  const basis = agg.lowConfidenceFlag
    ? `panel of ${agg.sampleSize}, dispersion ${agg.dispersion} — confident but split, treat with caution`
    : `dispersion-based across ${agg.sampleSize} member probabilit${agg.sampleSize === 1 ? 'y' : 'ies'} (${agg.method})`;
  return {
    panelProbability: agg.panelProbability,
    verbalBand: agg.verbalBand,
    dispersion: agg.dispersion,
    basis,
  };
}

function synthesizeDissent(agg: AggregationResult): BoardVerdict['dissent'] {
  return agg.dissenters.map((name) => ({
    memberName: name,
    position: 'Outside the winning stance.',
    grounds: '',
    survivedCrossExam: false,
  }));
}

function fallbackSignals(opts: GenerateVerdictOptions): string[] {
  // Pull the union of members' falsifiers as the signals to watch.
  const out = new Set<string>();
  for (const r of opts.discussion.responses) {
    for (const s of r.structuredData?.whatWouldChangeMyMind ?? []) {
      if (s.trim()) out.add(s.trim());
    }
  }
  return [...out].slice(0, 5);
}

function latestResponsePerMember(d: Discussion): Response[] {
  // The verdict synthesizes the board's settled positions — take each member's
  // most recent response (later rounds supersede earlier ones).
  const byMember = new Map<string, Response>();
  for (const r of d.responses) {
    const prev = byMember.get(r.memberId);
    if (!prev || r.turnNumber >= prev.turnNumber) byMember.set(r.memberId, r);
  }
  return [...byMember.values()];
}

function extractFailureModes(value: unknown): PreMortem['failureModes'] {
  if (!value || typeof value !== 'object') return [];
  const fm = (value as Record<string, unknown>).failureModes;
  if (!Array.isArray(fm)) return [];
  return fm
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
    .map((m) => ({ mode: str(m.mode), mitigation: str(m.mitigation), earlyWarningSignpost: str(m.earlyWarningSignpost) }))
    .filter((m) => m.mode.length > 0);
}

function extractEvaluation(value: unknown): BoardVerdict['evaluation'] {
  if (!value || typeof value !== 'object') return undefined;
  const e = value as Record<string, unknown>;
  const criteria = Array.isArray(e.criteria)
    ? e.criteria
        .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
        .map((c) => ({ name: str(c.name), weight: numberOr(c.weight, 0) }))
        .filter((c) => c.name.length > 0)
    : [];
  if (criteria.length === 0) return undefined;
  const matrix = Array.isArray(e.matrix)
    ? e.matrix.map((row) => (Array.isArray(row) ? row.map((n) => numberOr(n, 0)) : []))
    : [];
  const weightedTotals: Record<string, number> = {};
  if (e.weightedTotals && typeof e.weightedTotals === 'object') {
    for (const [k, v] of Object.entries(e.weightedTotals as Record<string, unknown>)) {
      weightedTotals[k] = numberOr(v, 0);
    }
  }
  return { criteria, matrix, weightedTotals, weightSensitivityNote: str(e.weightSensitivityNote) };
}

function extractScenarios(value: unknown): BoardVerdict['scenarios'] {
  if (!Array.isArray(value)) return undefined;
  const out = value
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => ({ name: str(s.name), robustRecommendation: s.robustRecommendation === true }))
    .filter((s) => s.name.length > 0);
  return out.length > 0 ? out : undefined;
}

function extractCommitment(value: unknown): BoardVerdict['commitment'] {
  if (!value || typeof value !== 'object') return { triggers: [] };
  const c = value as Record<string, unknown>;
  const owner = str(c.owner);
  return { owner: owner || undefined, triggers: asStringArray(c.triggers) };
}

const WEAKEST_LINK_ELEMENTS = ['frame', 'alternatives', 'information', 'values', 'reasoning', 'commitment'] as const;

function extractWeakestLink(value: unknown, agg: AggregationResult): BoardVerdict['weakestLink'] {
  if (value && typeof value === 'object') {
    const w = value as Record<string, unknown>;
    const element = WEAKEST_LINK_ELEMENTS.includes(w.element as (typeof WEAKEST_LINK_ELEMENTS)[number])
      ? (w.element as BoardVerdict['weakestLink']['element'])
      : undefined;
    const note = str(w.note);
    if (element) return { element, note };
    if (note) return { element: 'information', note };
  }
  // Default: a split panel is most often an information/values gap.
  return {
    element: 'information',
    note: agg.lowConfidenceFlag
      ? 'The panel is confident but split — the disagreement points to missing or contested information.'
      : 'Weakest link not explicitly identified.',
  };
}

function optionalStringArray(value: unknown): string[] | undefined {
  const arr = asStringArray(value);
  return arr.length > 0 ? arr : undefined;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === 'string' ? v.trim() : String(v ?? '').trim()))
    .filter((s) => s.length > 0);
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function numberOr(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
