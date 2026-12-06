import { describe, expect, it } from 'vitest';
import type { BoardVerdict, DecisionSession, Discussion, StorageService } from '../../../storage/types.js';
import {
  applyDecisionContext,
  ensureDecisionForCoachSession,
  ensureDecisionForDiscussion,
  promoteVerdictToDecision,
  reviewDueAt,
} from '../promote.js';

describe('promote verdict to decision', () => {
  it('maps verdict fields into an open Decision with door-type cadence', () => {
    const decision = promoteVerdictToDecision(discussion());
    expect(decision.source.discussionId).toBe('disc1');
    expect(decision.status).toBe('open');
    expect(decision.decisionText).toBe('Ship usage-based pricing.');
    expect(decision.confidenceAtDecision).toEqual({ panelProbability: 76, verbalBand: 'very likely' });
    expect(decision.signalsToWatch).toEqual(['churn rises']);
    expect(decision.decisionQualityRating).toBe(79);
    expect(new Date(decision.reviewDueAt!).getTime() - new Date(decision.createdAt).getTime()).toBe(14 * 86_400_000);
  });

  it('uses 60-day review cadence for two-way decisions', () => {
    const due = reviewDueAt('2026-01-01T00:00:00.000Z', 'two-way');
    expect(due).toBe('2026-03-02T00:00:00.000Z');
  });

  it('is idempotent for a discussion source', async () => {
    const storage = memoryStorage();
    const first = await ensureDecisionForDiscussion(storage, discussion());
    const second = await ensureDecisionForDiscussion(storage, discussion());
    expect(first?.created).toBe(true);
    expect(second?.created).toBe(false);
    expect(await storage.loadDecisions()).toHaveLength(1);
  });

  it('creates an acted Decision from coach decide', async () => {
    const storage = memoryStorage();
    const session: DecisionSession = {
      id: 'coach1',
      situation: 'Should we hire a COO?',
      messages: [],
      appliedPrinciples: [],
      status: 'decided',
      decision: 'Hire fractional COO',
      useBusinessWiki: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const result = await ensureDecisionForCoachSession(storage, session, 'Hire fractional COO');
    expect(result.created).toBe(true);
    expect(result.decision.source.decisionSessionId).toBe('coach1');
    expect(result.decision.status).toBe('acted');
    expect(result.decision.decidedAt).toBeTruthy();
  });

  it('carries the coach session principles and the stated criteria onto the decision', async () => {
    const storage = memoryStorage();
    const session: DecisionSession = {
      id: 'coach2',
      situation: 'Take the client without budget?',
      messages: [],
      appliedPrinciples: ['p1', 'p2'],
      status: 'decided',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const result = await ensureDecisionForCoachSession(storage, session, 'Say no', {
      criteria: ['margin above 40%', ' margin above 40% ', ''],
      principleIds: ['p2', 'p3'],
      doorType: 'one-way',
      reviewDays: 21,
    });
    expect(result.decision.principleIds).toEqual(['p1', 'p2', 'p3']);
    expect(result.decision.criteria).toEqual(['margin above 40%']);
    expect(result.decision.doorType).toBe('one-way');
    expect(result.decision.confidenceAtDecision).toBeUndefined();
    const days = (Date.parse(result.decision.reviewDueAt!) - Date.parse(result.decision.decidedAt!)) / 86_400_000;
    expect(days).toBe(21);
  });

  it('adds criteria to an already-tracked discussion decision instead of ignoring them', async () => {
    const storage = memoryStorage();
    await ensureDecisionForDiscussion(storage, discussion());
    const again = await ensureDecisionForDiscussion(storage, discussion(), { criteria: ['payback under 6 months'] });
    expect(again?.created).toBe(false);
    expect(again?.decision.criteria).toEqual(['payback under 6 months']);
    expect((await storage.loadDecisions())[0]?.criteria).toEqual(['payback under 6 months']);
  });

  it("stores the user's own probability as the forecast, so the decision is scored", () => {
    const base = promoteVerdictToDecision(discussion());
    const withOwn = applyDecisionContext(base, { probability: 65 });
    expect(withOwn.confidenceAtDecision?.panelProbability).toBe(65);
    expect(withOwn.confidenceAtDecision?.verbalBand).toMatch(/^own estimate/);
    expect(applyDecisionContext(base, { criteria: ['x'] }).confidenceAtDecision).toEqual(base.confidenceAtDecision);
  });

  it('keeps the review date unless the door type or the days change', () => {
    const base = promoteVerdictToDecision(discussion());
    expect(applyDecisionContext(base, { criteria: ['x'] }).reviewDueAt).toBe(base.reviewDueAt);
    expect(applyDecisionContext(base, { reviewDays: 3 }).reviewDueAt).not.toBe(base.reviewDueAt);
  });
});

function discussion(): Discussion {
  return {
    id: 'disc1',
    question: 'Should we change pricing?',
    title: 'Pricing',
    selectedMemberIds: [],
    responses: [],
    rounds: [],
    orchestratorState: {
      phase: 'concluded',
      reasoning: '',
      consensusLevel: 100,
      topicExploration: 100,
      repetitionDetected: false,
      shouldContinue: false,
      conversationQuality: 'good',
    },
    frame: {
      decision: 'Pricing decision',
      alternatives: [],
      criteria: [],
      heldFixed: [],
      domainValidity: 'wicked',
      doorType: 'one-way',
      generatedAt: '2026-01-01T00:00:00.000Z',
    },
    verdict: verdict(),
    totalTurns: 1,
    maxTurns: 1,
    userResponses: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    completedAt: '2026-01-01T00:00:00.000Z',
  };
}

function verdict(): BoardVerdict {
  return {
    frameEcho: { decision: 'Pricing decision', doorType: 'one-way', domainValidity: 'wicked' },
    recommendation: 'Ship usage-based pricing.',
    rationale: 'Rationale',
    alternatives: [],
    confidence: { panelProbability: 76, verbalBand: 'very likely', dispersion: 2, basis: 'dispersion' },
    dissent: [],
    premortem: { failureModes: [] },
    whatWouldChangeThis: ['churn rises'],
    commitment: { triggers: [] },
    weakestLink: { element: 'information', note: 'More churn data needed' },
    decisionQualitySelfRating: 79,
    generatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function memoryStorage(): StorageService {
  const decisions = new Map<string, import('../../../storage/types.js').Decision>();
  return {
    loadDecisions: async () => [...decisions.values()],
    loadDecisionById: async (id: string) => decisions.get(id) ?? null,
    saveDecision: async (d) => { decisions.set(d.id, d); },
    updateDecision: async (d) => { decisions.set(d.id, d); },
    deleteDecision: async (id: string) => { decisions.delete(id); },
  } as Partial<StorageService> as StorageService;
}
