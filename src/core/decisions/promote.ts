import type { BoardVerdict, Decision, DecisionSession, Discussion, StorageService } from '../../storage/types.js';
import { generateUUID, nowIso } from '../utils.js';

export function reviewDueAt(createdAt: string, doorType: Decision['doorType']): string {
  const d = new Date(createdAt);
  d.setUTCDate(d.getUTCDate() + (doorType === 'one-way' ? 14 : 60));
  return d.toISOString();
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

export function promoteCoachSessionToDecision(session: DecisionSession, decisionText: string): Decision {
  const createdAt = nowIso();
  return {
    id: generateUUID(),
    source: { decisionSessionId: session.id },
    title: (session.title?.trim() || session.situation).slice(0, 160),
    decisionText,
    doorType: 'two-way',
    domainValidity: 'wicked',
    signalsToWatch: [],
    status: 'acted',
    decidedAt: createdAt,
    reviewDueAt: reviewDueAt(createdAt, 'two-way'),
    createdAt,
    updatedAt: createdAt,
  };
}

export async function ensureDecisionForDiscussion(
  storage: StorageService,
  discussion: Discussion,
): Promise<{ decision: Decision; created: boolean } | undefined> {
  if (!discussion.verdict) return undefined;
  const existing = (await storage.loadDecisions()).find((d) => d.source.discussionId === discussion.id);
  if (existing) return { decision: existing, created: false };
  const decision = promoteVerdictToDecision(discussion, discussion.verdict);
  await storage.saveDecision(decision);
  return { decision, created: true };
}

export async function ensureDecisionForCoachSession(
  storage: StorageService,
  session: DecisionSession,
  decisionText: string,
): Promise<{ decision: Decision; created: boolean }> {
  const existing = (await storage.loadDecisions()).find((d) => d.source.decisionSessionId === session.id);
  if (existing) {
    const updated: Decision = {
      ...existing,
      decisionText,
      status: existing.status === 'resolved' ? existing.status : 'acted',
      decidedAt: existing.decidedAt ?? nowIso(),
      updatedAt: nowIso(),
    };
    await storage.updateDecision(updated);
    return { decision: updated, created: false };
  }
  const decision = promoteCoachSessionToDecision(session, decisionText);
  await storage.saveDecision(decision);
  return { decision, created: true };
}
