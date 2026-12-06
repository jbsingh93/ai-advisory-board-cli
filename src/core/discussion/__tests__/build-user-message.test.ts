import { describe, expect, it } from 'vitest';
import { buildMemberUserMessage } from '../build-user-message.js';
import type { AdvisoryBoardMember, DiscussionFrame, Response } from '../../../storage/types.js';

const MEMBER: AdvisoryBoardMember = {
  id: 'm1',
  name: 'Elon Musk',
  title: 'Founder',
  expertise: ['first principles'],
  persona: 'p',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

function peer(name: string): Response {
  return {
    memberId: name,
    memberName: name,
    content: `${name} thinks we should ship.`,
    timestamp: '',
    order: 1,
    roundNumber: 1,
    turnNumber: 1,
    isFollowUp: false,
    referencedMembers: [],
    sentiment: 'constructive',
    topicTags: [],
  };
}

describe('buildMemberUserMessage — hidePeersInRound (independent Round 1)', () => {
  const peers = [peer('Alexandra'), peer('Julian')];

  it('omits the peers section when hidePeersInRound is true', () => {
    const msg = buildMemberUserMessage({
      question: 'Should we pivot?',
      member: MEMBER,
      roundNumber: 1,
      previousResponsesInRound: peers,
      hidePeersInRound: true,
    });
    expect(msg).not.toContain('## Other members in this round so far');
    expect(msg).not.toContain('Alexandra thinks we should ship');
  });

  it('includes the peers section when hidePeersInRound is false', () => {
    const msg = buildMemberUserMessage({
      question: 'Should we pivot?',
      member: MEMBER,
      roundNumber: 1,
      previousResponsesInRound: peers,
      hidePeersInRound: false,
    });
    expect(msg).toContain('## Other members in this round so far');
    expect(msg).toContain('Alexandra');
  });

  it('still renders the question and closing contract when peers are hidden', () => {
    const msg = buildMemberUserMessage({
      question: 'Should we pivot?',
      member: MEMBER,
      roundNumber: 1,
      previousResponsesInRound: peers,
      hidePeersInRound: true,
    });
    expect(msg).toContain('## Original question');
    expect(msg).toContain('Should we pivot?');
    expect(msg).toContain('Respond as Elon Musk');
  });
});

describe('buildMemberUserMessage — decision frame injection (Phase 9 Gap 1)', () => {
  const frame: DiscussionFrame = {
    decision: 'Move SMB to usage-based pricing',
    alternatives: ['keep seat-based', 'usage-based'],
    criteria: ['NRR', 'CAC payback'],
    heldFixed: [],
    domainValidity: 'kind',
    doorType: 'one-way',
    generatedAt: '',
  };

  it('renders a compact Decision frame block with options, criteria, and reversibility', () => {
    const msg = buildMemberUserMessage({ question: 'Pricing?', member: MEMBER, roundNumber: 1, frame });
    expect(msg).toContain('## Decision frame');
    expect(msg).toContain('Move SMB to usage-based pricing');
    expect(msg).toContain('Options: keep seat-based; usage-based');
    expect(msg).toContain('Optimize for: NRR; CAC payback');
    expect(msg).toContain('one-way door');
  });

  it('omits the frame block entirely when no frame is provided', () => {
    const msg = buildMemberUserMessage({ question: 'Pricing?', member: MEMBER, roundNumber: 1 });
    expect(msg).not.toContain('## Decision frame');
  });
});
