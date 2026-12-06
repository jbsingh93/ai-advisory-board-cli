/**
 * Explorer sessions — the Principle Explorer as a resumable state machine.
 *
 * The interactive `aab principles explore` wizard keeps its state in memory
 * and needs a TTY. That rules it out for agents (and for Claude convening the
 * board from a chat), which can only run one non-interactive command at a
 * time. A session stores the whole wizard state on disk so each turn is its
 * own command: start → reply → accept/skip → … → review → save.
 *
 * The same functions drive the interactive wizard, so both paths share one
 * implementation of "what happens on a turn".
 */
import { existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { generateUUID, nowIso } from '../utils.js';
import { readJson, writeJsonAtomic } from '../../storage/io.js';
import { paths } from '../../storage/paths.js';
import { UserError } from '../errors.js';
import {
  EXPLORER_STEPS,
  applyStep,
  explorerReply,
  type ExplorerReplyOptions,
  type ExplorerReplyResult,
  type ExplorerStep,
  type ExplorerTurn,
  type ExplorerContext,
} from './principle-explorer.js';
import type { AppSettings, Principle } from '../../storage/types.js';

export type ExplorerDraft = Pick<Principle, 'title' | 'description' | 'category'> & Partial<Principle>;

export type ExplorerSessionStatus = 'exploring' | 'review' | 'saved';

export interface ExplorerSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** Set when refining an existing principle; absent for a new draft. */
  principleId?: string;
  draft: ExplorerDraft;
  /** The steps this session walks, in canonical order (may be a subset). */
  steps: ExplorerStep[];
  /** Index into `steps`; equal to `steps.length` once every step is done. */
  stepIndex: number;
  /** Every turn so far, all steps, in order. */
  history: ExplorerTurn[];
  /** The coach's latest `**Suggested X:**` value for the current step, if any. */
  pendingSuggested?: string;
  /** Steps the user accepted or skipped, for the review summary. */
  outcomes: Partial<Record<ExplorerStep, 'accepted' | 'edited' | 'skipped'>>;
  status: ExplorerSessionStatus;
  /** Id of the principle written by `save` (same as principleId when updating). */
  savedPrincipleId?: string;
}

export function createExplorerSession(input: {
  draft: ExplorerDraft;
  principleId?: string;
  steps?: ExplorerStep[];
}): ExplorerSession {
  const steps = input.steps && input.steps.length > 0 ? [...input.steps] : [...EXPLORER_STEPS];
  const now = nowIso();
  return {
    id: generateUUID(),
    createdAt: now,
    updatedAt: now,
    principleId: input.principleId,
    draft: { ...input.draft },
    steps,
    stepIndex: 0,
    history: [],
    outcomes: {},
    status: 'exploring',
  };
}

export function currentStep(session: ExplorerSession): ExplorerStep | undefined {
  return session.steps[session.stepIndex];
}

type ReplyFn = (
  ctx: ExplorerContext,
  userMessage: string,
  settings: AppSettings,
  opts?: ExplorerReplyOptions,
) => Promise<ExplorerReplyResult>;

/**
 * Run one coach turn on the current step. With an empty `userMessage` the
 * coach opens (or re-opens) the step. Returns a new session object; the
 * caller persists it.
 */
export async function runExplorerTurn(
  session: ExplorerSession,
  userMessage: string,
  settings: AppSettings,
  opts: ExplorerReplyOptions & { replyFn?: ReplyFn } = {},
): Promise<{ session: ExplorerSession; result: ExplorerReplyResult }> {
  const step = currentStep(session);
  if (!step || session.status !== 'exploring') {
    throw new UserError(
      'All steps are done — nothing left to explore in this session.',
      'Review the draft and save it, or start a new session.',
    );
  }
  const isFirstMessage = !session.history.some((t) => t.step === step);
  const reply = opts.replyFn ?? explorerReply;
  const result = await reply(
    { principle: session.draft, history: session.history, step, isFirstMessage },
    userMessage,
    settings,
    opts,
  );
  const history = [...session.history];
  const trimmed = userMessage.trim();
  if (trimmed) history.push({ step, role: 'user', content: trimmed });
  history.push({ step, role: 'assistant', content: result.reply });
  return {
    session: {
      ...session,
      history,
      // Only the latest reply counts: if the coach went back to asking, the
      // earlier suggestion is stale and must not be accepted by accident.
      pendingSuggested: result.suggested,
      updatedAt: nowIso(),
    },
    result,
  };
}

/**
 * Accept the current step's value — the coach's pending suggestion, or the
 * user's own `override` — write it into the draft and move on.
 */
export function acceptStep(session: ExplorerSession, override?: string): ExplorerSession {
  const step = currentStep(session);
  if (!step || session.status !== 'exploring') {
    throw new UserError('No step is open in this session.', 'Review and save the draft instead.');
  }
  const value = (override ?? session.pendingSuggested ?? '').trim();
  if (!value) {
    throw new UserError(
      `The coach has not suggested a value for "${step}" yet.`,
      'Answer the coach (reply) until it suggests one, pass your own value, or skip the step.',
    );
  }
  const draft = applyStep(session.draft, step, value) as ExplorerDraft;
  const outcome = override !== undefined && override.trim() !== (session.pendingSuggested ?? '').trim()
    ? 'edited'
    : 'accepted';
  return advance({ ...session, draft, outcomes: { ...session.outcomes, [step]: outcome } });
}

export function skipStep(session: ExplorerSession): ExplorerSession {
  const step = currentStep(session);
  if (!step || session.status !== 'exploring') {
    throw new UserError('No step is open in this session.');
  }
  return advance({ ...session, outcomes: { ...session.outcomes, [step]: 'skipped' } });
}

function advance(session: ExplorerSession): ExplorerSession {
  const stepIndex = session.stepIndex + 1;
  return {
    ...session,
    stepIndex,
    pendingSuggested: undefined,
    status: stepIndex >= session.steps.length ? 'review' : 'exploring',
    updatedAt: nowIso(),
  };
}

/** Edit a field of the draft during review (or at any point). */
export function editDraftField(
  session: ExplorerSession,
  field: 'title' | 'description' | 'category' | 'behavior' | 'antiPattern' | 'triggerQuestions' | 'examples' | 'priority',
  value: string | string[] | number,
): ExplorerSession {
  return { ...session, draft: { ...session.draft, [field]: value }, updatedAt: nowIso() };
}

/** Turn the finished draft into a Principle (new, or merged onto `existing`). */
export function draftToPrinciple(session: ExplorerSession, existing?: Principle): Principle {
  const d = session.draft;
  const now = nowIso();
  if (existing) {
    return {
      ...existing,
      title: d.title || existing.title,
      description: d.description ?? existing.description,
      category: d.category ?? existing.category,
      behavior: d.behavior ?? existing.behavior,
      antiPattern: d.antiPattern || undefined,
      triggerQuestions: d.triggerQuestions && d.triggerQuestions.length > 0 ? d.triggerQuestions : undefined,
      examples: d.examples && d.examples.length > 0 ? d.examples : undefined,
      priority: d.priority ?? existing.priority,
      updatedAt: now,
    };
  }
  return {
    id: generateUUID(),
    category: d.category,
    title: d.title,
    description: d.description ?? '',
    behavior: d.behavior ?? '',
    antiPattern: d.antiPattern || undefined,
    triggerQuestions: d.triggerQuestions && d.triggerQuestions.length > 0 ? d.triggerQuestions : undefined,
    priority: d.priority ?? 5,
    examples: d.examples && d.examples.length > 0 ? d.examples : undefined,
    isActive: d.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };
}

// ----------------------------------------------------------------
// Persistence — one JSON file per session under <workspace>/explorer-sessions/
// ----------------------------------------------------------------

function sessionsDir(root: string): string {
  return paths(root).explorerSessions;
}

export function saveExplorerSession(root: string, session: ExplorerSession): void {
  writeJsonAtomic(join(sessionsDir(root), `${session.id}.json`), session);
}

export function listExplorerSessions(root: string): ExplorerSession[] {
  const dir = sessionsDir(root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson<ExplorerSession | null>(join(dir, f), null))
    .filter((s): s is ExplorerSession => !!s && typeof s.id === 'string')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Load by full id or a unique prefix of at least 4 characters. */
export function loadExplorerSession(root: string, idOrPrefix: string): ExplorerSession {
  const all = listExplorerSessions(root);
  const exact = all.find((s) => s.id === idOrPrefix);
  if (exact) return exact;
  const matches = idOrPrefix.length >= 4 ? all.filter((s) => s.id.startsWith(idOrPrefix)) : [];
  if (matches.length === 1 && matches[0]) return matches[0];
  if (matches.length > 1) {
    throw new UserError(`Ambiguous session id "${idOrPrefix}"`, 'Use more characters of the id.');
  }
  throw new UserError(`No explorer session matches "${idOrPrefix}"`, 'Run `aab principles session list`.');
}

export function deleteExplorerSession(root: string, id: string): void {
  const file = join(sessionsDir(root), `${id}.json`);
  if (existsSync(file)) unlinkSync(file);
}
