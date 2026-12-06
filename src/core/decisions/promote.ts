import type { BoardVerdict, Decision, DecisionSession, Discussion, StorageService } from '../../storage/types.js';
import { generateUUID, nowIso } from '../utils.js';
import { verbalBand } from '../discussion/aggregate.js';

export function reviewDueAt(createdAt: string, doorType: Decision['doorType'], days?: number): string {
  const d = new Date(createdAt);
  const offset = typeof days === 'number' && Number.isFinite(days) && days > 0 ? Math.round(days) : doorType === 'one-way' ? 14 : 60;
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString();
}

/**
 * What the user adds when a decision is written down (Dalio, Life 5.9b): the
 * criteria that decide it and the principles they come from. Plus the door
 * type and when to look back at it.
 */
export interface DecisionContextInput {
  criteria?: string[];
  principleIds?: string[];
  doorType?: Decision['doorType'];
  reviewDays?: number;
  /**
   * The user's own estimate (0-100) that the decision works out. Dalio, Life
   * 5.6: every decision is a bet. With it, the decision is scored at outcome,
   * so the user's own calibration can be tracked, not only the board's.
   */
  probability?: number;
}

function ownForecast(probability: number | undefined): Decision['confidenceAtDecision'] {
  if (typeof probability !== 'number' || !Number.isFinite(probability)) return undefined;
  const p = Math.min(100, Math.max(0, Math.round(probability)));
  return { panelProbability: p, verbalBand: `own estimate, ${verbalBand(p)}` };
}

function cleanList(values: string[] | undefined): string[] | undefined {
  const out = [...new Set((values ?? []).map((v) => v.trim()).filter(Boolean))];
  return out.length > 0 ? out : undefined;
}

/** Merge new criteria/principles onto a decision; set door type and review date when given. */
export function applyDecisionContext(decision: Decision, input: DecisionContextInput): Decision {
  const doorType = input.doorType ?? decision.doorType;
  const criteria = cleanList([...(decision.criteria ?? []), ...(input.criteria ?? [])]);
  const principleIds = cleanList([...(decision.principleIds ?? []), ...(input.principleIds ?? [])]);
  const reviewChanged = input.reviewDays !== undefined || doorType !== decision.doorType;
  return {
    ...decision,
    confidenceAtDecision: ownForecast(input.probability) ?? decision.confidenceAtDecision,
    doorType,
    criteria,
    principleIds,
    reviewDueAt: reviewChanged
      ? reviewDueAt(decision.decidedAt ?? decision.createdAt, doorType, input.reviewDays)
      : decision.reviewDueAt,
    updatedAt: nowIso(),
  };
}

export function decisionTitleFromDiscussion(discussion: Discussion): string {
  return (discussion.title?.trim() || discussion.frame?.decision || discussion.question).slice(0, 160);
}

export function promoteVerdictToDecision(discussion: Discussion, verdict: BoardVerdict = discussion.verdict!): Decision {
  const createdAt = nowIso();
  const doorType = verdict.frameEcho?.doorType ?? discussion.frame?.doorType ?? 'two-way';
  const domainValidity = verdict.frameEcho?.domainValidity ?? discussion.frame?.domainValidity ?? 'wicked';
  return {
    id: generateUUID(),
    source: { discussionId: discussion.id },
    title: decisionTitleFromDiscussion(discussion),
    decisionText: verdict.recommendation,
    doorType,
    domainValidity,
    verdictRecommendation: verdict.recommendation,
    confidenceAtDecision: {
      panelProbability: verdict.confidence.panelProbability,
      verbalBand: verdict.confidence.verbalBand,
    },
    signalsToWatch: verdict.whatWouldChangeThis ?? [],
    status: 'open',
    decisionQualityRating: verdict.decisionQualitySelfRating,
    reviewDueAt: reviewDueAt(createdAt, doorType),
    createdAt,
    updatedAt: createdAt,
  };
}

export function promoteCoachSessionToDecision(
  session: DecisionSession,
  decisionText: string,
  input: DecisionContextInput = {},
): Decision {
  const createdAt = nowIso();
  const doorType = input.doorType ?? 'two-way';
  return {
    id: generateUUID(),
    source: { decisionSessionId: session.id },
    title: (session.title?.trim() || session.situation).slice(0, 160),
    decisionText,
    doorType,
    domainValidity: 'wicked',
    signalsToWatch: [],
    // The principles the coach actually used carry over to the decision, so the
    // outcome can later be traced back to them.
    principleIds: cleanList([...(session.appliedPrinciples ?? []), ...(input.principleIds ?? [])]),
    criteria: cleanList(input.criteria),
    confidenceAtDecision: ownForecast(input.probability),
    status: 'acted',
    decidedAt: createdAt,
    reviewDueAt: reviewDueAt(createdAt, doorType, input.reviewDays),
    createdAt,
    updatedAt: createdAt,
  };
}

export async function ensureDecisionForDiscussion(
  storage: StorageService,
  discussion: Discussion,
  input?: DecisionContextInput,
): Promise<{ decision: Decision; created: boolean } | undefined> {
  if (!discussion.verdict) return undefined;
  const hasInput = !!input && Object.values(input).some((v) => v !== undefined && !(Array.isArray(v) && v.length === 0));
  const existing = (await storage.loadDecisions()).find((d) => d.source.discussionId === discussion.id);
  if (existing) {
    if (!hasInput) return { decision: existing, created: false };
    const updated = applyDecisionContext(existing, input!);
    await storage.updateDecision(updated);
    return { decision: updated, created: false };
  }
  const base = promoteVerdictToDecision(discussion, discussion.verdict);
  const decision = hasInput ? applyDecisionContext(base, input!) : base;
  await storage.saveDecision(decision);
  return { decision, created: true };
}

export async function ensureDecisionForCoachSession(
  storage: StorageService,
  session: DecisionSession,
  decisionText: string,
  input: DecisionContextInput = {},
): Promise<{ decision: Decision; created: boolean }> {
  const existing = (await storage.loadDecisions()).find((d) => d.source.decisionSessionId === session.id);
  if (existing) {
    const updated: Decision = applyDecisionContext(
      {
        ...existing,
        decisionText,
        status: existing.status === 'resolved' ? existing.status : 'acted',
        decidedAt: existing.decidedAt ?? nowIso(),
      },
      { ...input, principleIds: [...(session.appliedPrinciples ?? []), ...(input.principleIds ?? [])] },
    );
    await storage.updateDecision(updated);
    return { decision: updated, created: false };
  }
  const decision = promoteCoachSessionToDecision(session, decisionText, input);
  await storage.saveDecision(decision);
  return { decision, created: true };
}
