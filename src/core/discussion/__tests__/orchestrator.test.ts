import { describe, expect, it } from 'vitest';
import { createInitialOrchestratorState, updateOrchestratorState } from '../orchestrator.js';
import type {
  ConversationRound,
  OrchestratorDecision,
  Response,
  ResponseStructuredData,
} from '../../../storage/types.js';

function resp(name: string, content: string, structuredData?: ResponseStructuredData): Response {
  return {
    memberId: name,
    memberName: name,
    content,
    timestamp: '',
    order: 1,
    roundNumber: 1,
    turnNumber: 1,
    isFollowUp: false,
    referencedMembers: [],
    sentiment: 'constructive',
    topicTags: [],
    structuredData,
  };
}

function round(responses: Response[]): ConversationRound {
  return {
    roundNumber: 1,
    responses,
    orchestratorDecision: { action: 'continue', reasoning: '', consensusReached: false, confidence: 0 },
    startedAt: '',
  };
}

const DECISION: OrchestratorDecision = {
  action: 'continue',
  reasoning: 'go on',
  consensusReached: false,
  confidence: 70,
};

describe('updateOrchestratorState — consensus from recommendation grouping', () => {
  it('is 100 when every member recommends the same thing', () => {
    const r = round([
      resp('A', 'whatever', { recommendation: 'Ship usage-based pricing' }),
      resp('B', 'different prose entirely', { recommendation: 'ship usage-based pricing' }),
    ]);
    const state = updateOrchestratorState(createInitialOrchestratorState(), DECISION, r);
    expect(state.consensusLevel).toBe(100);
  });

  it('reflects the largest stance group (2 of 3 → 67)', () => {
    const r = round([
      resp('A', 'x', { recommendation: 'ship now' }),
      resp('B', 'y', { recommendation: 'ship now' }),
      resp('C', 'z', { recommendation: 'wait' }),
    ]);
    const state = updateOrchestratorState(createInitialOrchestratorState(), DECISION, r);
    expect(state.consensusLevel).toBe(67);
  });

  it('does NOT move on the word "agree" — string-matching is dead', () => {
    const r = round([
      resp('A', 'I completely agree, yes, exactly right!'),
      resp('B', 'Agreed — yes, exactly.'),
    ]);
    const state = updateOrchestratorState(createInitialOrchestratorState(), DECISION, r);
    // No recommendations present → consensus is unknown (0), not inflated to 100.
    expect(state.consensusLevel).toBe(0);
  });

  it('topicExploration reflects stance diversity', () => {
    const converged = round([
      resp('A', 'x', { recommendation: 'ship now' }),
      resp('B', 'y', { recommendation: 'ship now' }),
    ]);
    const split = round([
      resp('A', 'x', { recommendation: 'ship now' }),
      resp('B', 'y', { recommendation: 'wait' }),
    ]);
    const convergedState = updateOrchestratorState(createInitialOrchestratorState(), DECISION, converged);
    const splitState = updateOrchestratorState(createInitialOrchestratorState(), DECISION, split);
    expect(convergedState.topicExploration).toBe(50); // 1 group / 2 members
    expect(splitState.topicExploration).toBe(100); // 2 groups / 2 members
  });
});
