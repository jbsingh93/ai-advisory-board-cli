import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FsStorageService } from '../../../storage/fs-storage-service.js';
import type { Decision, Discussion } from '../../../storage/types.js';
import { DEFAULT_SETTINGS } from '../../../storage/types.js';
import { resolveDecisionOutcome } from '../lifecycle.js';

let roots: string[] = [];

afterEach(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
  roots = [];
});

describe('decision storage and lifecycle', () => {
  it('round-trips decisions and appends calibration JSONL', async () => {
    const storage = tempStorage();
    const decision = openDecision();
    await storage.saveDecision(decision);
    expect((await storage.loadDecisions())[0]?.id).toBe('decision1');
    expect((await storage.loadDecisionById('decision1'))?.title).toBe('Pricing');

    await storage.appendCalibrationRecord({
      id: 'cal1',
      decisionId: 'decision1',
      panelProbability: 70,
      doorType: 'two-way',
      decidedAt: '2026-01-01T00:00:00.000Z',
      resolvedAt: '2026-02-01T00:00:00.000Z',
      outcome: 'succeeded',
      brier: 0.09,
      logScore: 0.35,
      createdAt: '2026-02-01T00:00:00.000Z',
    });
    const records = await storage.loadCalibrationRecords({ since: '2026-02-01' });
    expect(records).toHaveLength(1);
    expect(records[0]?.brier).toBe(0.09);
  });

  it('resolves outcome, scores calibration, and preserves decisionQualityRating', async () => {
    const storage = tempStorage();
    await storage.saveSettings({
      ...DEFAULT_SETTINGS,
      knowledgeWiki: { ...DEFAULT_SETTINGS.knowledgeWiki!, enabled: false },
    });
    await storage.saveDecision(openDecision());
    await storage.saveDiscussion(discussionWithMemberProbabilities());
    const decision = (await storage.loadDecisionById('decision1'))!;

    const result = await resolveDecisionOutcome({
      storage,
      settings: await storage.loadSettings(),
      decision,
      outcome: 'partial',
      notes: 'Mixed result.',
    });

    expect(result.decision.status).toBe('resolved');
    expect(result.decision.outcome).toBe('partial');
    expect(result.decision.decisionQualityRating).toBe(88);
    expect(result.decision.brierScore).toBe(0.04);
    expect(result.calibrationRecord?.brier).toBe(0.04);
    expect(result.calibrationRecord?.perMember?.Ada?.brier).toBe(0.09);
    expect(await storage.loadCalibrationRecords()).toHaveLength(1);
  });

  it('refuses to resolve the same decision twice', async () => {
    const storage = tempStorage();
    await storage.saveSettings({
      ...DEFAULT_SETTINGS,
      knowledgeWiki: { ...DEFAULT_SETTINGS.knowledgeWiki!, enabled: false },
    });
    await storage.saveDecision(openDecision());
    const settings = await storage.loadSettings();
    const first = await resolveDecisionOutcome({ storage, settings, decision: openDecision(), outcome: 'succeeded' });
    await expect(
      resolveDecisionOutcome({ storage, settings, decision: first.decision, outcome: 'failed' }),
    ).rejects.toThrow(/already resolved/);
    expect(await storage.loadCalibrationRecords()).toHaveLength(1);
  });

  it('does not score a decision that carried no forecast', async () => {
    const storage = tempStorage();
    await storage.saveSettings({
      ...DEFAULT_SETTINGS,
      knowledgeWiki: { ...DEFAULT_SETTINGS.knowledgeWiki!, enabled: false },
    });
    const { confidenceAtDecision: _omit, ...noForecast } = openDecision();
    await storage.saveDecision(noForecast);
    const result = await resolveDecisionOutcome({
      storage,
      settings: await storage.loadSettings(),
      decision: noForecast,
      outcome: 'succeeded',
    });
    expect(result.decision.status).toBe('resolved');
    expect(result.calibrationRecord).toBeUndefined();
    expect(await storage.loadCalibrationRecords()).toHaveLength(0);
  });

  it('ignores an id that is not a plain id', async () => {
    const storage = tempStorage();
    expect(await storage.loadDecisionById('../settings')).toBeNull();
  });
});

function tempStorage(): FsStorageService {
  const root = mkdtempSync(join(tmpdir(), 'aab-decisions-'));
  roots.push(root);
  return new FsStorageService({ id: 'test', root, scope: 'project' });
}

function openDecision(): Decision {
  return {
    id: 'decision1',
    source: { discussionId: 'discussion1' },
    title: 'Pricing',
    decisionText: 'Ship usage-based pricing',
    doorType: 'two-way',
    domainValidity: 'wicked',
    confidenceAtDecision: { panelProbability: 70, verbalBand: 'likely' },
    signalsToWatch: [],
    status: 'acted',
    decisionQualityRating: 88,
    decidedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function discussionWithMemberProbabilities(): Discussion {
  return {
    id: 'discussion1',
    question: 'Pricing?',
    selectedMemberIds: ['m1'],
    responses: [
      {
        memberId: 'm1',
        memberName: 'Ada',
        content: 'Do it',
        timestamp: '2026-01-01T00:00:00.000Z',
        order: 1,
        roundNumber: 1,
        turnNumber: 1,
        isFollowUp: false,
        referencedMembers: [],
        sentiment: 'neutral',
        topicTags: [],
        structuredData: { probability: 80 },
      },
    ],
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
    totalTurns: 1,
    maxTurns: 1,
    userResponses: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    completedAt: '2026-01-01T00:00:00.000Z',
  };
}
