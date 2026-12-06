import { describe, expect, it } from 'vitest';
import type { Decision, Discussion, Response } from '../../../storage/types.js';
import {
  brier,
  buildCalibrationRecord,
  logScore,
  outcomeToBinary,
  perMemberBrier,
  summarizeCalibration,
} from '../scoring.js';

describe('decision scoring', () => {
  it('maps outcomes, with partial as 0.5 and learning excluded', () => {
    expect(outcomeToBinary('succeeded')).toBe(1);
    expect(outcomeToBinary('partial')).toBe(0.5);
    expect(outcomeToBinary('failed')).toBe(0);
    expect(outcomeToBinary('learning')).toBeUndefined();
  });

  it('computes Brier and log scores from unit probabilities', () => {
    expect(brier(0.7, 1)).toBeCloseTo(0.09);
    expect(brier(0.7, 0.5)).toBeCloseTo(0.04);
    expect(logScore(0.7, 1)).toBeCloseTo(0.356675);
  });

  it('computes per-member Brier from structured probabilities', () => {
    const responses: Response[] = [
      response('m1', 'Ada', 80),
      response('m2', 'Grace', 40),
      response('m3', 'No Prob', undefined),
    ];
    const scored = perMemberBrier(responses, 1);
    expect(scored.scores).toEqual({ Ada: 0.04, Grace: 0.36 });
    expect(scored.record.Ada).toEqual({ probability: 80, brier: 0.04 });
  });

  it('scores a dissenter on the complement, so arguing against a success is not rewarded', () => {
    const responses: Response[] = [response('m1', 'Ada', 80), response('m2', 'Grace', 90)];
    // Grace argued for the other option at 90%; the chosen option succeeded.
    const scored = perMemberBrier(responses, 1, new Set(['grace']));
    expect(scored.scores.Ada).toBeCloseTo(0.04);
    expect(scored.scores.Grace).toBeCloseTo(0.81);
    expect(scored.record.Grace?.dissented).toBe(true);
  });

  it('builds a calibration record without using decision quality as outcome score', () => {
    const decision: Decision = {
      id: 'd1',
      source: { discussionId: 'disc1' },
      title: 'Decision',
      decisionText: 'Ship it',
      doorType: 'two-way',
      domainValidity: 'wicked',
      confidenceAtDecision: { panelProbability: 75, verbalBand: 'likely' },
      signalsToWatch: [],
      status: 'resolved',
      outcome: 'partial',
      decisionQualityRating: 92,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      resolvedAt: '2026-02-01T00:00:00.000Z',
    };
    const discussion = { responses: [response('m1', 'Ada', 75)] } as Discussion;
    const result = buildCalibrationRecord({ decision, discussion, outcome: 'partial', createdAt: '2026-02-01T00:00:00.000Z' });
    expect(result.decisionPatch.brierScore).toBe(0.0625);
    expect(result.record.brier).toBe(0.0625);
    expect(decision.decisionQualityRating).toBe(92);
  });

  it('summarizes reliability buckets and per-member leaderboard', () => {
    const summary = summarizeCalibration([
      record('r1', 75, 'succeeded', 0.0625, { Ada: { probability: 80, brier: 0.04 } }),
      record('r2', 45, 'failed', 0.2025, { Ada: { probability: 40, brier: 0.16 }, Grace: { probability: 60, brier: 0.36 } }),
    ], new Date('2026-02-15T00:00:00.000Z'));
    expect(summary.count).toBe(2);
    expect(summary.brier).toBe(0.1325);
    expect(summary.buckets.find((b) => b.label === '60-79%')?.count).toBe(1);
    expect(summary.perMember[0]?.memberName).toBe('Ada');
  });
});

function response(memberId: string, memberName: string, probability?: number): Response {
  return {
    memberId,
    memberName,
    content: 'content',
    timestamp: '',
    order: 1,
    roundNumber: 1,
    turnNumber: 1,
    isFollowUp: false,
    referencedMembers: [],
    sentiment: 'neutral',
    topicTags: [],
    structuredData: probability === undefined ? {} : { probability },
  };
}

function record(
  id: string,
  panelProbability: number,
  outcome: 'succeeded' | 'partial' | 'failed',
  brierScore: number,
  perMember: Record<string, { probability: number; brier: number }>,
) {
  return {
    id,
    decisionId: `d-${id}`,
    panelProbability,
    doorType: 'two-way' as const,
    decidedAt: '2026-01-01T00:00:00.000Z',
    resolvedAt: '2026-02-01T00:00:00.000Z',
    outcome,
    brier: brierScore,
    logScore: 0.5,
    perMember,
    createdAt: '2026-02-01T00:00:00.000Z',
  };
}
