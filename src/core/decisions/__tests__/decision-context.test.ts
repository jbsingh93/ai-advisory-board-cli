import { describe, expect, it } from 'vitest';
import type { Principle } from '../../../storage/types.js';
import { decisionContextFromFlags, principleTitles, resolvePrincipleRef } from '../decision-context.js';

function principle(id: string, title: string): Principle {
  return {
    id,
    category: 'work',
    title,
    description: '',
    behavior: '',
    priority: 5,
    isActive: true,
    createdAt: 'x',
    updatedAt: 'x',
  };
}

const principles = [
  principle('aaaa1111-0000', 'Embrace Reality'),
  principle('bbbb2222-0000', 'Cash before growth'),
  principle('cccc3333-0000', 'Cash is a lagging signal'),
];

describe('decision context flags', () => {
  it('resolves principles by id, short id, title and a unique part of the title', () => {
    expect(resolvePrincipleRef(principles, 'aaaa1111-0000').title).toBe('Embrace Reality');
    expect(resolvePrincipleRef(principles, 'bbbb').title).toBe('Cash before growth');
    expect(resolvePrincipleRef(principles, 'embrace reality').title).toBe('Embrace Reality');
    expect(resolvePrincipleRef(principles, 'growth').title).toBe('Cash before growth');
  });

  it('refuses an ambiguous or unknown principle', () => {
    expect(() => resolvePrincipleRef(principles, 'cash')).toThrow(/several/);
    expect(() => resolvePrincipleRef(principles, 'nope')).toThrow(/No principle/);
  });

  it('validates door type and review days', () => {
    expect(() => decisionContextFromFlags({ door: 'sideways' }, principles)).toThrow(/one-way or two-way/);
    expect(() => decisionContextFromFlags({ reviewDays: '-3' }, principles)).toThrow(/positive/);
    const input = decisionContextFromFlags(
      { criterion: ['a'], principle: ['Embrace'], door: 'one-way', reviewDays: '10' },
      principles,
    );
    expect(input).toEqual({
      probability: undefined,
      criteria: ['a'],
      principleIds: ['aaaa1111-0000'],
      doorType: 'one-way',
      reviewDays: 10,
    });
    expect(decisionContextFromFlags({ probability: '70%' }, principles).probability).toBe(70);
    expect(() => decisionContextFromFlags({ probability: '170' }, principles)).toThrow(/0 to 100/);
  });

  it('shows deleted principles as such', () => {
    expect(principleTitles(['aaaa1111-0000', 'zzzz9999-gone'], principles)).toEqual([
      'Embrace Reality',
      'zzzz9999 (deleted principle)',
    ]);
  });
});
