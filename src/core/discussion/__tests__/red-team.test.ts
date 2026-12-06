/**
 * Red-team / pre-mortem tests (Phase 9 Gap 1). runClaude is mocked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const runClaudeMock = vi.fn();
vi.mock('../../../llm/claude-code-runner.js', () => ({
  runClaude: (...args: unknown[]) => runClaudeMock(...args),
  extractText: (r: { text?: string } | undefined) => (r && typeof r.text === 'string' ? r.text : ''),
}));

import { runRedTeam } from '../red-team.js';
import type { AggregationResult, AppSettings, Response } from '../../../storage/types.js';

const SETTINGS = { researchModel: 'opus', perCallBudgetUsd: 2 } as AppSettings;

const AGG: AggregationResult = {
  panelProbability: 68,
  verbalBand: 'likely',
  winningStance: 'Ship usage-based pricing',
  dispersion: 12,
  lowConfidenceFlag: false,
  clusters: [],
  dissenters: [],
  method: 'confidence-weighted',
  sampleSize: 3,
  generatedAt: '',
};

function mkResponse(name: string, recommendation: string): Response {
  return {
    memberId: name,
    memberName: name,
    content: `${name} reasons about it.`,
    timestamp: '',
    order: 1,
    roundNumber: 1,
    turnNumber: 1,
    isFollowUp: false,
    referencedMembers: [],
    sentiment: 'constructive',
    topicTags: [],
    structuredData: { recommendation },
  };
}

function reply(obj: unknown) {
  return { text: JSON.stringify(obj), json: { usage: {}, cost_usd: 0 } };
}

afterEach(() => runClaudeMock.mockReset());

describe('runRedTeam', () => {
  it('parses a pre-mortem with failure modes and assumption statuses', async () => {
    runClaudeMock.mockResolvedValue(
      reply({
        failureModes: [
          { mode: 'Churn spikes', mitigation: 'Grandfather existing', earlyWarningSignpost: 'NRR dips below 100%' },
        ],
        keyAssumptions: [
          { assumption: 'Demand is elastic', status: 'caveated' },
          { assumption: 'No competitor reaction', status: 'unsupported' },
        ],
        strongestCounterCase: 'Seat-based is stickier than we think.',
      }),
    );
    const pm = await runRedTeam({ question: 'Q?', responses: [mkResponse('A', 'ship')], aggregation: AGG, settings: SETTINGS });
    expect(pm).toBeDefined();
    expect(pm!.failureModes).toHaveLength(1);
    expect(pm!.failureModes[0]!.earlyWarningSignpost).toContain('NRR');
    expect(pm!.keyAssumptions.find((a) => a.status === 'unsupported')).toBeTruthy();
    expect(pm!.strongestCounterCase).toContain('Seat-based');
  });

  it('is cross-agent — never spawns with a member --agent persona', async () => {
    runClaudeMock.mockResolvedValue(reply({ failureModes: [{ mode: 'x' }], keyAssumptions: [], strongestCounterCase: '' }));
    await runRedTeam({
      question: 'Q?',
      responses: [mkResponse('Alice', 'ship'), mkResponse('Bob', 'wait')],
      aggregation: AGG,
      settings: SETTINGS,
    });
    const callArg = runClaudeMock.mock.calls[0]![0] as Record<string, unknown>;
    expect(callArg.agent).toBeUndefined();
  });

  it('returns undefined when the payload is unparseable', async () => {
    runClaudeMock.mockResolvedValue({ text: 'garbage', json: {} });
    const pm = await runRedTeam({ question: 'Q?', responses: [mkResponse('A', 'ship')], aggregation: AGG, settings: SETTINGS });
    expect(pm).toBeUndefined();
  });

  it('returns undefined when the call throws (non-blocking)', async () => {
    runClaudeMock.mockRejectedValue(new Error('boom'));
    const pm = await runRedTeam({ question: 'Q?', responses: [mkResponse('A', 'ship')], aggregation: AGG, settings: SETTINGS });
    expect(pm).toBeUndefined();
  });
});
