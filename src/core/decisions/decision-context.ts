/**
 * Shared CLI plumbing for writing down what a decision rests on (Dalio, Life
 * 5.9b): the criteria and the principles. Used by `aab decide` and
 * `aab coach decide`.
 */
import type { Command } from 'commander';
import { UserError } from '../errors.js';
import type { Decision, Principle } from '../../storage/types.js';
import type { DecisionContextInput } from './promote.js';

function collect(value: string, previous: string[] = []): string[] {
  return [...previous, value];
}

export interface DecisionContextFlags {
  criterion?: string[];
  principle?: string[];
  door?: string;
  reviewDays?: string;
  probability?: string;
}

/** Adds --criterion, --principle, --door and --review-days to a command. */
export function addDecisionContextOptions(cmd: Command): Command {
  return cmd
    .option('--criterion <text>', 'a criterion that decides this one (repeatable)', collect, [])
    .option('--principle <idOrTitle>', 'a principle the decision rests on: id, short id or title (repeatable)', collect, [])
    .option('--door <type>', 'one-way (hard to undo) or two-way (easy to undo)')
    .option('--review-days <n>', 'look back at the outcome in this many days (default: 14 one-way, 60 two-way)')
    .option('--probability <0-100>', 'your own estimate that it works out; makes the decision count in calibration');
}

/** Find one principle by id, short id (>= 4 chars), exact title or a unique part of the title. */
export function resolvePrincipleRef(principles: Principle[], ref: string): Principle {
  const q = ref.trim();
  const lower = q.toLowerCase();
  const exact = principles.find((p) => p.id === q);
  if (exact) return exact;
  if (q.length >= 4) {
    const byShort = principles.filter((p) => p.id.startsWith(q));
    if (byShort.length === 1) return byShort[0]!;
  }
  const byTitle = principles.find((p) => p.title.toLowerCase() === lower);
  if (byTitle) return byTitle;
  const partial = principles.filter((p) => p.title.toLowerCase().includes(lower));
  if (partial.length === 1) return partial[0]!;
  // Prefer an active principle over inactive ones with a similar title.
  const active = partial.filter((p) => p.isActive);
  if (active.length === 1) return active[0]!;
  if (partial.length > 1) {
    throw new UserError(
      `"${ref}" matches several principles: ${partial.map((p) => `${p.title} (${p.id.slice(0, 8)})`).join(', ')}`,
      'Use more of the title or the short id.',
    );
  }
  throw new UserError(`No principle matches "${ref}"`, 'Run `aab principles list`.');
}

export function decisionContextFromFlags(flags: DecisionContextFlags, principles: Principle[]): DecisionContextInput {
  let doorType: Decision['doorType'] | undefined;
  if (flags.door !== undefined) {
    if (flags.door !== 'one-way' && flags.door !== 'two-way') {
      throw new UserError(`--door must be one-way or two-way, not "${flags.door}"`);
    }
    doorType = flags.door;
  }
  let reviewDays: number | undefined;
  if (flags.reviewDays !== undefined) {
    const n = Number(flags.reviewDays);
    if (!Number.isFinite(n) || n <= 0) throw new UserError('--review-days must be a positive number of days');
    reviewDays = n;
  }
  let probability: number | undefined;
  if (flags.probability !== undefined) {
    const n = Number(String(flags.probability).replace(/%$/, ''));
    if (!Number.isFinite(n) || n < 0 || n > 100) throw new UserError('--probability must be a number from 0 to 100');
    probability = n;
  }
  return {
    probability,
    criteria: flags.criterion ?? [],
    principleIds: (flags.principle ?? []).map((ref) => resolvePrincipleRef(principles, ref).id),
    doorType,
    reviewDays,
  };
}

/** "Title (priority 8)" for each id; unknown ids are shown as such. */
export function principleTitles(ids: string[] | undefined, principles: Principle[]): string[] {
  return (ids ?? []).map((id) => {
    const p = principles.find((pp) => pp.id === id);
    return p ? p.title : `${id.slice(0, 8)} (deleted principle)`;
  });
}
