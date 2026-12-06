import type { CalibrationRecord, Decision, Discussion, Response } from '../../storage/types.js';
import { generateUUID, nowIso } from '../utils.js';

export type DecisionOutcome = NonNullable<Decision['outcome']>;
export type ScorableDecisionOutcome = Exclude<DecisionOutcome, 'learning'>;

const EPSILON = 1e-6;

export function outcomeToBinary(outcome: DecisionOutcome): number | undefined {
  if (outcome === 'succeeded') return 1;
  if (outcome === 'partial') return 0.5;
  if (outcome === 'failed') return 0;
  return undefined;
}

export function brier(probability: number, actual: number): number {
  const p = clamp01(probability);
  return round6((p - actual) ** 2);
}

export function logScore(probability: number, actual: number): number {
  const p = Math.min(1 - EPSILON, Math.max(EPSILON, probability));
  return round6(-(actual * Math.log(p) + (1 - actual) * Math.log(1 - p)));
}

export function brierSkillScore(brierScore: number, baseRate = 0.5): number {
  const base = brier(baseRate, 1);
  if (base <= 0) return 0;
  return round6(1 - brierScore / base);
}

export function probabilityPercentToUnit(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0.5;
  return clamp01(value / 100);
}

export function latestResponsePerMember(discussion: Discussion): Response[] {
  const byMember = new Map<string, Response>();
  for (const response of discussion.responses || []) {
    const prev = byMember.get(response.memberId);
    if (!prev || response.turnNumber >= prev.turnNumber) byMember.set(response.memberId, response);
  }
  return [...byMember.values()];
}

/**
 * Score each member against the outcome of the decision that was taken.
 *
 * A member's `probability` means "how likely is MY recommendation right", not
 * "how likely is the chosen option right". For a member who agreed with the
 * chosen option the two are the same. For a dissenter (named in the verdict's
 * dissent) we read it as the binary complement: 90% sure the other option was
 * right means 10% that the chosen one works. Without this, a dissenter who
 * argued against a decision that then succeeded would be rewarded for it.
 */
export function perMemberBrier(
  responses: Response[],
  actual: number,
  dissenters: ReadonlySet<string> = new Set(),
): { scores: Record<string, number>; record: NonNullable<CalibrationRecord['perMember']> } {
  const scores: Record<string, number> = {};
  const record: NonNullable<CalibrationRecord['perMember']> = {};
  for (const response of responses) {
    const raw = response.structuredData?.probability;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const key = response.memberName || response.memberId;
    const dissented = dissenters.has(normalizeName(key));
    const pOwn = probabilityPercentToUnit(raw);
    const p = dissented ? 1 - pOwn : pOwn;
    const score = brier(p, actual);
    scores[key] = score;
    record[key] = dissented ? { probability: raw, brier: score, dissented: true } : { probability: raw, brier: score };
  }
  return { scores, record };
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/** Members whose position the verdict records as dissent. */
export function verdictDissenters(discussion: Discussion | null | undefined): Set<string> {
  const names = (discussion?.verdict?.dissent ?? []).map((d) => normalizeName(d.memberName ?? '')).filter(Boolean);
  return new Set(names);
}

export function buildCalibrationRecord(opts: {
  decision: Decision;
  discussion?: Discussion | null;
  outcome: ScorableDecisionOutcome;
  createdAt?: string;
}): { decisionPatch: Pick<Decision, 'brierScore' | 'perMemberBrier'>; record: CalibrationRecord } {
  const actual = outcomeToBinary(opts.outcome);
  if (actual === undefined) throw new Error(`Outcome "${opts.outcome}" is excluded from calibration scoring.`);

  const panelProbability = opts.decision.confidenceAtDecision?.panelProbability ?? 50;
  const p = probabilityPercentToUnit(panelProbability);
  const responses = opts.discussion ? latestResponsePerMember(opts.discussion) : [];
  const member = perMemberBrier(responses, actual, verdictDissenters(opts.discussion));
  const createdAt = opts.createdAt ?? nowIso();
  const score = brier(p, actual);

  return {
    decisionPatch: {
      brierScore: score,
      perMemberBrier: Object.keys(member.scores).length > 0 ? member.scores : undefined,
    },
    record: {
      id: generateUUID(),
      decisionId: opts.decision.id,
      discussionId: opts.decision.source.discussionId,
      panelProbability,
      doorType: opts.decision.doorType,
      decidedAt: opts.decision.decidedAt ?? opts.decision.createdAt,
      resolvedAt: opts.decision.resolvedAt ?? createdAt,
      outcome: opts.outcome,
      brier: score,
      logScore: logScore(p, actual),
      perMember: Object.keys(member.record).length > 0 ? member.record : undefined,
      createdAt,
    },
  };
}

export interface CalibrationSummary {
  count: number;
  brier: number | null;
  logScore: number | null;
  velocity: number;
  buckets: Array<{ label: string; min: number; max: number; count: number; averageForecast: number; actualRate: number; brier: number }>;
  perMember: Array<{ memberName: string; count: number; brier: number }>;
}

export function summarizeCalibration(records: CalibrationRecord[], now = new Date()): CalibrationSummary {
  const scored = records.filter((r) => r.outcome !== 'learning');
  const count = scored.length;
  const brierAvg = count > 0 ? round6(scored.reduce((sum, r) => sum + r.brier, 0) / count) : null;
  const logAvg = count > 0 ? round6(scored.reduce((sum, r) => sum + r.logScore, 0) / count) : null;
  const oldest = scored[0]?.resolvedAt ? new Date(scored[0].resolvedAt) : null;
  // Velocity = decisions resolved in the last 30 days. (Extrapolating a rate
  // from the oldest record made one decision resolved today read as "30/30d".)
  const since = now.getTime() - 30 * 86_400_000;
  const recent = scored.filter((r) => {
    const t = Date.parse(r.resolvedAt ?? '');
    return Number.isFinite(t) && t >= since && t <= now.getTime() + 86_400_000;
  }).length;

  const bucketDefs = [
    { label: '0-39%', min: 0, max: 39 },
    { label: '40-59%', min: 40, max: 59 },
    { label: '60-79%', min: 60, max: 79 },
    { label: '80-100%', min: 80, max: 100 },
  ];
  const buckets = bucketDefs.map((b) => {
    const rows = scored.filter((r) => r.panelProbability >= b.min && r.panelProbability <= b.max);
    const actuals = rows
      .map((r) => outcomeToBinary(r.outcome))
      .filter((v): v is number => typeof v === 'number');
    return {
      ...b,
      count: rows.length,
      averageForecast: rows.length > 0 ? round6(rows.reduce((sum, r) => sum + r.panelProbability, 0) / rows.length) : 0,
      actualRate: actuals.length > 0 ? round6(actuals.reduce((sum, v) => sum + v, 0) / actuals.length) : 0,
      brier: rows.length > 0 ? round6(rows.reduce((sum, r) => sum + r.brier, 0) / rows.length) : 0,
    };
  });

  const memberTotals = new Map<string, { sum: number; count: number }>();
  for (const row of scored) {
    for (const [memberName, value] of Object.entries(row.perMember ?? {})) {
      const current = memberTotals.get(memberName) ?? { sum: 0, count: 0 };
      current.sum += value.brier;
      current.count += 1;
      memberTotals.set(memberName, current);
    }
  }

  return {
    count,
    brier: brierAvg,
    logScore: logAvg,
    velocity: recent,
    buckets,
    perMember: [...memberTotals.entries()]
      .map(([memberName, v]) => ({ memberName, count: v.count, brier: round6(v.sum / v.count) }))
      .sort((a, b) => a.brier - b.brier || b.count - a.count),
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
