/**
 * Frame pass tests (Phase 9 Gap 1). runClaude is mocked — no real Claude calls.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const runClaudeMock = vi.fn();
vi.mock('../../../llm/claude-code-runner.js', () => ({
  runClaude: (...args: unknown[]) => runClaudeMock(...args),
  extractText: (r: { text?: string } | undefined) => (r && typeof r.text === 'string' ? r.text : ''),
}));

import { runFramePass, deterministicFrame } from '../frame.js';
import type { AppSettings } from '../../../storage/types.js';

const SETTINGS = { fastModel: 'haiku', perCallBudgetUsd: 1 } as AppSettings;

function reply(obj: unknown) {
  return { text: JSON.stringify(obj), json: { usage: {}, cost_usd: 0 } };
}

afterEach(() => runClaudeMock.mockReset());

describe('runFramePass', () => {
  it('parses a well-formed frame and preserves its classification', async () => {
    runClaudeMock.mockResolvedValue(
      reply({
        decision: 'Move SMB to usage-based pricing?',
        alternatives: ['keep seat-based', 'hybrid', 'usage-based'],
        criteria: ['NRR', 'CAC payback'],
        heldFixed: ['no price increase for enterprise'],
        domainValidity: 'kind',
        doorType: 'one-way',
        horizon: '12 months',
      }),
    );
    const frame = await runFramePass({ question: 'Should we go usage-based?', settings: SETTINGS });
    expect(frame.decision).toBe('Move SMB to usage-based pricing?');
    expect(frame.alternatives).toHaveLength(3);
    expect(frame.domainValidity).toBe('kind');
    expect(frame.doorType).toBe('one-way');
    expect(frame.horizon).toBe('12 months');
    expect(frame.generatedAt).toBeTruthy();
  });

  it('fills the question + conservative defaults on a partial payload', async () => {
    runClaudeMock.mockResolvedValue(reply({ alternatives: ['a', 'b'] }));
    const frame = await runFramePass({ question: 'Raise a round?', settings: SETTINGS });
    expect(frame.decision).toBe('Raise a round?'); // decision missing → question
    expect(frame.domainValidity).toBe('wicked'); // default
    expect(frame.doorType).toBe('two-way'); // default
    expect(frame.alternatives).toEqual(['a', 'b']);
  });

  it('degrades to a deterministic frame when the call fails', async () => {
    runClaudeMock.mockRejectedValue(new Error('spawn failed'));
    const frame = await runFramePass({ question: 'Pivot or not?', settings: SETTINGS });
    expect(frame.decision).toBe('Pivot or not?');
    expect(frame.alternatives).toEqual([]);
    expect(frame.doorType).toBe('two-way');
    expect(frame.domainValidity).toBe('wicked');
  });

  it('degrades when the payload is unparseable', async () => {
    runClaudeMock.mockResolvedValue({ text: 'not json at all', json: {} });
    const frame = await runFramePass({ question: 'Q?', settings: SETTINGS });
    expect(frame.decision).toBe('Q?');
  });
});

describe('deterministicFrame', () => {
  it('takes the question at face value and assumes the riskier defaults', () => {
    const frame = deterministicFrame('  Should we ship?  ');
    expect(frame.decision).toBe('Should we ship?');
    expect(frame.domainValidity).toBe('wicked');
    expect(frame.doorType).toBe('two-way');
    expect(frame.alternatives).toEqual([]);
  });
});
