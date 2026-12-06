import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  acceptStep,
  createExplorerSession,
  currentStep,
  draftToPrinciple,
  editDraftField,
  listExplorerSessions,
  loadExplorerSession,
  runExplorerTurn,
  saveExplorerSession,
  skipStep,
} from '../explorer-session.js';
import { extractSuggested, type ExplorerContext } from '../principle-explorer.js';
import type { AppSettings, Principle } from '../../../storage/types.js';

const settings = {} as AppSettings;
const draft = { title: 'Pain + Reflection', description: 'Learn from mistakes.', category: 'meta' as const, priority: 5, behavior: '' };

/** Fake coach: records what it was given, answers with a canned reply. */
function fakeCoach(replies: string[]) {
  const calls: Array<{ ctx: ExplorerContext; userMessage: string }> = [];
  const replyFn = async (ctx: ExplorerContext, userMessage: string) => {
    calls.push({ ctx, userMessage });
    const reply = replies.shift() ?? 'What specifically happened?';
    const suggested = extractSuggested(reply, ctx.step);
    return { reply, synthesised: !!suggested, suggested };
  };
  return { calls, replyFn };
}

describe('explorer session', () => {
  it('keeps the coach\'s own question in the history within a step', async () => {
    const { calls, replyFn } = fakeCoach(['When did this last happen?', '**Suggested Anti-Pattern:** Blaming others.']);
    let s = createExplorerSession({ draft, steps: ['antipattern'] });
    s = (await runExplorerTurn(s, '', settings, { replyFn })).session;
    s = (await runExplorerTurn(s, 'Last week, I blamed the client.', settings, { replyFn })).session;
    // Second call must see the coach's first question in the same-step history.
    expect(calls[1]?.ctx.history.map((t) => t.content)).toEqual(['When did this last happen?']);
    expect(calls[1]?.ctx.isFirstMessage).toBe(false);
    expect(s.pendingSuggested).toBe('Blaming others.');
  });

  it('walks the chosen steps, then lands in review', async () => {
    const { replyFn } = fakeCoach(['**Suggested Trigger Questions:**\n1. Am I blaming?\n\n2. What did I miss?']);
    let s = createExplorerSession({ draft, steps: ['triggers', 'examples'] });
    expect(currentStep(s)).toBe('triggers');
    s = (await runExplorerTurn(s, '', settings, { replyFn })).session;
    s = acceptStep(s);
    expect(s.draft.triggerQuestions).toEqual(['Am I blaming?', 'What did I miss?']);
    expect(currentStep(s)).toBe('examples');
    s = skipStep(s);
    expect(s.status).toBe('review');
    expect(s.outcomes).toEqual({ triggers: 'accepted', examples: 'skipped' });
  });

  it('drops a stale suggestion when the coach goes back to asking', async () => {
    const { replyFn } = fakeCoach(['**Suggested Behavior:** Write it down.', 'Hm, give me an example first?']);
    let s = createExplorerSession({ draft, steps: ['behavior'] });
    s = (await runExplorerTurn(s, '', settings, { replyFn })).session;
    s = (await runExplorerTurn(s, 'not quite', settings, { replyFn })).session;
    expect(s.pendingSuggested).toBeUndefined();
    expect(() => acceptStep(s)).toThrow(/not suggested/);
    s = acceptStep(s, 'Log every painful moment the same day.');
    expect(s.outcomes.behavior).toBe('edited');
  });

  it('merges onto an existing principle without touching id or createdAt', () => {
    const existing: Principle = {
      id: 'p1', title: 'Old', description: 'd', category: 'work', behavior: 'b', priority: 6,
      isActive: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    };
    let s = createExplorerSession({ draft: { ...existing }, principleId: 'p1', steps: ['antipattern'] });
    s = acceptStep(s, 'Avoiding the hard talk.');
    s = editDraftField(s, 'priority', 9);
    const out = draftToPrinciple(s, existing);
    expect(out.id).toBe('p1');
    expect(out.createdAt).toBe(existing.createdAt);
    expect(out.antiPattern).toBe('Avoiding the hard talk.');
    expect(out.priority).toBe(9);
  });

  it('persists and resolves by short id', () => {
    const root = mkdtempSync(join(tmpdir(), 'aab-explorer-'));
    try {
      const s = createExplorerSession({ draft });
      saveExplorerSession(root, s);
      expect(listExplorerSessions(root)).toHaveLength(1);
      expect(loadExplorerSession(root, s.id.slice(0, 8)).id).toBe(s.id);
      expect(() => loadExplorerSession(root, 'zzzzzzzz')).toThrow(/No explorer session/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
