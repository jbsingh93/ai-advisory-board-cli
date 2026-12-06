/**
 * Board Verdict tests (Phase 9 Gap 1). runClaude is mocked. The load-bearing
 * invariants: a recommendation is always forced, and confidence comes from the
 * Gap-2 aggregation — never the model's self-report.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const runClaudeMock = vi.fn();
vi.mock('../../../llm/claude-code-runner.js', () => ({
  runClaude: (...args: unknown[]) => runClaudeMock(...args),
  extractText: (r: { text?: string } | undefined) => (r && typeof r.text === 'string' ? r.text : ''),
}));

import { generateVerdict, deterministicVerdict } from '../verdict.js';
import type { AggregationResult, AppSettings, Discussion, PreMortem, Response } from '../../../storage/types.js';

const SETTINGS = { researchModel: 'opus', perCallBudgetUsd: 2, decisionIntelligence: { verdictModel: 'opus', verdictThinkingEffort: 'high' } } as AppSettings;

const AGG: AggregationResult = {
  panelProbability: 60,
  verbalBand: 'likely',
  winningStance: 'Ship usage-based pricing',
  dispersion: 25,
  lowConfidenceFlag: true,
  clusters: [
    { label: 'Ship usage-based pricing', memberNames: ['Alice', 'Bob'], representativeStance: 'go usage-based' },
    { label: 'Stay seat-based', memberNames: ['Cleo'], representativeStance: 'keep seats' },
  ],
  dissenters: ['Cleo'],
  method: 'surprisingly-popular',
  sampleSize: 3,
  generatedAt: '',
};

function mkResponse(name: string, recommendation: string, whatWouldChangeMyMind?: string[]): Response {
  return {
    memberId: name,
    memberName: name,
    content: `${name}'s full reasoning here.`,
    timestamp: '',
    order: 1,
    roundNumber: 1,
    turnNumber: 1,
    isFollowUp: false,
    referencedMembers: [],
    sentiment: 'constructive',
    topicTags: [],
    structuredData: { recommendation, probability: 70, whatWouldChangeMyMind },
  };
}

function mkDiscussion(): Discussion {
  return {
    id: 'd1',
    question: 'Should we go usage-based?',
    responses: [
      mkResponse('Alice', 'Ship usage-based pricing', ['churn spikes']),
      mkResponse('Bob', 'Ship usage-based pricing'),
      mkResponse('Cleo', 'Stay seat-based', ['CAC doubles']),
    ],
    rounds: [],
    orchestratorState: {
      phase: 'concluded', reasoning: '', consensusLevel: 0, topicExploration: 0,
      repetitionDetected: false, shouldContinue: false, conversationQuality: 'good',
    },
    totalTurns: 3,
    maxTurns: 6,
    userResponses: [],
    createdAt: '',
    completedAt: '2026-06-22T00:00:00Z',
  };
}

function reply(obj: unknown) {
  return { text: JSON.stringify(obj), json: { usage: {}, cost_usd: 0 } };
}

afterEach(() => runClaudeMock.mockReset());

describe('generateVerdict', () => {
  it('takes confidence from the aggregation, NOT the model self-report', async () => {
    // Model claims 95% confidence — must be ignored in favor of the panel's 60%.
    runClaudeMock.mockResolvedValue(
      reply({
        recommendation: 'Ship usage-based pricing for SMB in Q3',
        confidence: { panelProbability: 95, verbalBand: 'almost certain', dispersion: 1 },
        decisionQualitySelfRating: 80,
      }),
    );
    const v = await generateVerdict({ discussion: mkDiscussion(), aggregation: AGG, settings: SETTINGS });
    expect(v.confidence.panelProbability).toBe(60);
    expect(v.confidence.verbalBand).toBe('likely');
    expect(v.confidence.dispersion).toBe(25);
    expect(v.confidence.basis).toContain('split'); // lowConfidenceFlag surfaced
    expect(v.recommendation).toContain('usage-based');
    expect(v.decisionQualitySelfRating).toBe(80);
  });

  it('forces a recommendation even when the model omits one', async () => {
    runClaudeMock.mockResolvedValue(reply({ rationale: 'some reasoning but no call' }));
    const v = await generateVerdict({ discussion: mkDiscussion(), aggregation: AGG, settings: SETTINGS });
    expect(v.recommendation).toBe('Ship usage-based pricing'); // winning stance
  });

  it('prefers the red-team pre-mortem over the model-emitted one', async () => {
    const preMortem: PreMortem = {
      failureModes: [{ mode: 'Grounded red-team failure', mitigation: 'm', earlyWarningSignpost: 's' }],
      keyAssumptions: [],
      strongestCounterCase: 'counter',
      generatedAt: '',
    };
    runClaudeMock.mockResolvedValue(
      reply({
        recommendation: 'Ship it',
        premortem: { failureModes: [{ mode: 'Model-invented failure' }] },
      }),
    );
    const v = await generateVerdict({ discussion: mkDiscussion(), aggregation: AGG, preMortem, settings: SETTINGS });
    expect(v.premortem.failureModes).toHaveLength(1);
    expect(v.premortem.failureModes[0]!.mode).toBe('Grounded red-team failure');
  });

  it('falls back to members\' falsifiers for whatWouldChangeThis when the model omits them', async () => {
    runClaudeMock.mockResolvedValue(reply({ recommendation: 'Ship it' }));
    const v = await generateVerdict({ discussion: mkDiscussion(), aggregation: AGG, settings: SETTINGS });
    expect(v.whatWouldChangeThis).toEqual(expect.arrayContaining(['churn spikes', 'CAC doubles']));
  });

  it('degrades to a deterministic verdict when the call fails', async () => {
    runClaudeMock.mockRejectedValue(new Error('boom'));
    const v = await generateVerdict({ discussion: mkDiscussion(), aggregation: AGG, settings: SETTINGS });
    expect(v.recommendation).toBe('Ship usage-based pricing');
    expect(v.confidence.panelProbability).toBe(60);
  });
});

describe('deterministicVerdict', () => {
  it('forces recommendation + confidence from the aggregation alone', () => {
    const v = deterministicVerdict({ discussion: mkDiscussion(), aggregation: AGG, settings: SETTINGS });
    expect(v.recommendation).toBe('Ship usage-based pricing');
    expect(v.confidence.panelProbability).toBe(60);
    expect(v.dissent.map((d) => d.memberName)).toContain('Cleo');
    // A confident-but-split panel rates its own process quality lower.
    expect(v.decisionQualitySelfRating).toBe(40);
  });
});
