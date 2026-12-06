/**
 * finalizeConclusion tests (Phase 9 Gap 1 §3.5). aggregate / red-team / verdict /
 * summarize / ingest are mocked — no real Claude calls. Verifies the verdict is
 * generated once when enabled, skipped when disabled, and that a verdict failure
 * never blocks conclude.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const aggregateMock = vi.fn();
const redTeamMock = vi.fn();
const verdictMock = vi.fn();
const summarizeMock = vi.fn();
const ingestMock = vi.fn();

vi.mock('../aggregate.js', () => ({ aggregateRound: (...a: unknown[]) => aggregateMock(...a) }));
vi.mock('../red-team.js', () => ({ runRedTeam: (...a: unknown[]) => redTeamMock(...a) }));
vi.mock('../verdict.js', () => ({ generateVerdict: (...a: unknown[]) => verdictMock(...a) }));
vi.mock('../summarize.js', () => ({ summarizeDiscussion: (...a: unknown[]) => summarizeMock(...a) }));
vi.mock('../../knowledge/ingest.js', () => ({ ingestDiscussionRaw: (...a: unknown[]) => ingestMock(...a) }));
// existsSync false → the wiki auto-ingest branch short-circuits cleanly.
vi.mock('node:fs', async (importActual) => {
  const actual = await importActual<typeof import('node:fs')>();
  return { ...actual, existsSync: () => false };
});

import { finalizeConclusion } from '../finalize.js';
import type {
  AdvisoryBoardMember,
  AggregationResult,
  AppSettings,
  BoardVerdict,
  Decision,
  Discussion,
  Response,
} from '../../../storage/types.js';

const AGG: AggregationResult = {
  panelProbability: 60, verbalBand: 'likely', winningStance: 'Ship', dispersion: 10,
  lowConfidenceFlag: false, clusters: [], dissenters: [], method: 'confidence-weighted',
  sampleSize: 2, generatedAt: '',
};

const VERDICT = { recommendation: 'Ship it', confidence: { panelProbability: 60, verbalBand: 'likely', dispersion: 10, basis: 'x' } } as BoardVerdict;

function mkResponse(name: string): Response {
  return {
    memberId: name, memberName: name, content: 'x', timestamp: '', order: 1,
    roundNumber: 1, turnNumber: 1, isFollowUp: false, referencedMembers: [],
    sentiment: 'constructive', topicTags: [], structuredData: { recommendation: 'Ship' },
  };
}

function mkDiscussion(completed = true): Discussion {
  return {
    id: 'd1', question: 'Q?', responses: [mkResponse('Alice'), mkResponse('Bob')],
    rounds: [{ roundNumber: 1, responses: [], orchestratorDecision: { action: 'conclude', reasoning: '', consensusReached: true, confidence: 90 }, startedAt: '' }],
    orchestratorState: { phase: 'concluded', reasoning: '', consensusLevel: 0, topicExploration: 0, repetitionDetected: false, shouldContinue: false, conversationQuality: 'good' },
    totalTurns: 2, maxTurns: 6, userResponses: [], createdAt: '',
    completedAt: completed ? '2026-06-22T00:00:00Z' : undefined,
  };
}

function fakeStorage(): { storage: import('../../../storage/types.js').StorageService; saved: Discussion[]; decisions: Decision[] } {
  const saved: Discussion[] = [];
  const decisions: Decision[] = [];
  const storage = {
    saveDiscussion: vi.fn(async (d: Discussion) => { saved.push(JSON.parse(JSON.stringify(d))); }),
    loadDecisions: vi.fn(async () => decisions),
    saveDecision: vi.fn(async (d: Decision) => { decisions.push(JSON.parse(JSON.stringify(d))); }),
    getWorkspaceRoot: () => 'C:/nonexistent-ws',
    getWorkspaceId: () => 'ws',
    appendTokenUsageLog: vi.fn(async () => undefined),
  } as unknown as import('../../../storage/types.js').StorageService;
  return { storage, saved, decisions };
}

const MEMBERS: AdvisoryBoardMember[] = [
  { id: 'Alice', name: 'Alice', title: 'T', expertise: [], persona: 'p', isActive: true, createdAt: '', updatedAt: '' },
  { id: 'Bob', name: 'Bob', title: 'T', expertise: [], persona: 'p', isActive: true, createdAt: '', updatedAt: '' },
];

function settings(over: Partial<AppSettings['decisionIntelligence']> = {}): AppSettings {
  return {
    autoSummarization: false,
    decisionIntelligence: { enabled: true, verdict: true, redTeam: false, ...over },
  } as AppSettings;
}

afterEach(() => {
  aggregateMock.mockReset();
  redTeamMock.mockReset();
  verdictMock.mockReset();
  summarizeMock.mockReset();
  ingestMock.mockReset();
});

describe('finalizeConclusion', () => {
  it('generates and persists the verdict exactly once when enabled', async () => {
    aggregateMock.mockResolvedValue(AGG);
    verdictMock.mockResolvedValue(VERDICT);
    const { storage, decisions } = fakeStorage();
    const discussion = mkDiscussion();
    const events: string[] = [];

    await finalizeConclusion({
      discussion, members: MEMBERS, settings: settings(), storage,
      onProgress: (e) => events.push(e.stage),
    });

    expect(aggregateMock).toHaveBeenCalledTimes(1);
    expect(verdictMock).toHaveBeenCalledTimes(1);
    expect(discussion.verdict).toEqual(VERDICT);
    expect(events).toContain('verdict_started');
    expect(events).toContain('verdict_done');
    expect(events).toContain('decision_created');
    expect(decisions).toHaveLength(1);
    expect(decisions[0]?.source.discussionId).toBe('d1');
  });

  it('skips the verdict when decisionIntelligence.verdict is false', async () => {
    const { storage } = fakeStorage();
    const discussion = mkDiscussion();
    await finalizeConclusion({ discussion, members: MEMBERS, settings: settings({ verdict: false }), storage });
    expect(aggregateMock).not.toHaveBeenCalled();
    expect(verdictMock).not.toHaveBeenCalled();
    expect(discussion.verdict).toBeUndefined();
  });

  it('does nothing when the discussion is not concluded', async () => {
    const { storage } = fakeStorage();
    const discussion = mkDiscussion(false);
    await finalizeConclusion({ discussion, members: MEMBERS, settings: settings(), storage });
    expect(verdictMock).not.toHaveBeenCalled();
    expect(discussion.verdict).toBeUndefined();
  });

  it('does not block conclude when verdict generation throws', async () => {
    aggregateMock.mockResolvedValue(AGG);
    verdictMock.mockRejectedValue(new Error('verdict boom'));
    const { storage } = fakeStorage();
    const discussion = mkDiscussion();
    const events: string[] = [];

    await expect(
      finalizeConclusion({ discussion, members: MEMBERS, settings: settings(), storage, onProgress: (e) => events.push(e.stage) }),
    ).resolves.toBeUndefined();
    expect(discussion.verdict).toBeUndefined();
    expect(events).toContain('verdict_failed');
  });

  it('does not regenerate when a verdict already exists (no --force)', async () => {
    const { storage } = fakeStorage();
    const discussion = mkDiscussion();
    discussion.verdict = VERDICT;
    await finalizeConclusion({ discussion, members: MEMBERS, settings: settings(), storage });
    expect(verdictMock).not.toHaveBeenCalled();
  });
});
