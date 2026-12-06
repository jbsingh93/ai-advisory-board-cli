/**
 * Conclusion pipeline (Phase 9 Gap 1 — DECISION_INTELLIGENCE.md §3.5).
 *
 * `finalizeConclusion()` centralizes everything that must happen when a
 * discussion concludes, across ALL four conclude paths (start, continue
 * post-round, continue pre-round-gate, follow-up):
 *
 *   1. ensure the ConversationSummary (autoSummarization)
 *   2. Decision Intelligence verdict: aggregate (Gap 2) → red-team → verdict → persist
 *   3. (Gap 3 — auto-create an open Decision; wired in Chunk 3)
 *   4. auto-ingest the concluded discussion into the Knowledge Wiki
 *
 * Every step is wrapped so a failure never blocks conclude. This also fixes a
 * pre-existing bug: the `continueDiscussion` pre-round-gate conclude path never
 * called the auto-ingest hook — routing it through here closes that gap.
 */
import { existsSync } from 'node:fs';
import { logger } from '../logger.js';
import { resolveWorkspace, paths } from '../../storage/paths.js';
import { ingestDiscussionRaw } from '../knowledge/ingest.js';
import { summarizeDiscussion } from './summarize.js';
import { aggregateRound } from './aggregate.js';
import { runRedTeam } from './red-team.js';
import { generateVerdict } from './verdict.js';
import { ensureDecisionForDiscussion } from '../decisions/promote.js';
import type {
  AdvisoryBoardMember,
  AppSettings,
  BoardVerdict,
  Decision,
  Discussion,
  Response,
  StorageService,
} from '../../storage/types.js';

export type FinalizeProgressEvent =
  | { stage: 'verdict_started' }
  | { stage: 'verdict_done'; verdict: BoardVerdict }
  | { stage: 'verdict_failed'; error: string }
  | { stage: 'decision_created'; decision: Decision };

export interface FinalizeConclusionOptions {
  discussion: Discussion;
  members: AdvisoryBoardMember[];
  settings: AppSettings;
  storage: StorageService;
  /** Where .claude/agents/ lives (red-team agent cwd). Default process.cwd(). */
  projectRoot?: string;
  signal?: AbortSignal;
  onProgress?: (event: FinalizeProgressEvent) => void;
  /** Regenerate the verdict even if one already exists (used by `aab discuss verdict --force`). */
  forceVerdict?: boolean;
}

export async function finalizeConclusion(opts: FinalizeConclusionOptions): Promise<void> {
  const { discussion, members, settings, storage } = opts;
  if (!discussion.completedAt) return;

  // 1. Ensure a summary (it feeds both the verdict prompt and auto-ingest).
  await ensureSummary(discussion, members, settings, storage);

  // 2. Board Verdict (Gap 1). Gated; default ON. Never blocks conclude.
  await maybeGenerateVerdict(opts);
  await maybeAutoCreateDecision(opts);

  // 3. Gap 3 — auto-create an open Decision from the verdict. Wired in Chunk 3.

  // 4. Auto-ingest into the Knowledge Wiki (Phase 1.5).
  await maybeAutoIngest(discussion, members, settings, storage);
}

/**
 * Generate (or regenerate) the Board Verdict for a discussion and persist it.
 * Exposed for the `aab discuss verdict` command, which runs it on demand for any
 * discussion — including legacy ones with no `frame`.
 */
export async function generateAndPersistVerdict(opts: FinalizeConclusionOptions): Promise<BoardVerdict | undefined> {
  const { discussion, settings, storage } = opts;
  try {
    opts.onProgress?.({ stage: 'verdict_started' });
    const responses = latestResponsePerMember(discussion);
    if (responses.length === 0) {
      opts.onProgress?.({ stage: 'verdict_failed', error: 'no member responses to synthesize' });
      return undefined;
    }
    const aggregation = await aggregateRound({
      responses,
      settings,
      storage,
      discussionId: discussion.id,
      signal: opts.signal,
    });

    const redTeamEnabled = settings.decisionIntelligence?.redTeam !== false;
    const preMortem = redTeamEnabled
      ? await runRedTeam({
          question: discussion.question,
          responses,
          aggregation,
          frame: discussion.frame,
          settings,
          workspaceRoot: storage.getWorkspaceRoot(),
          projectRoot: opts.projectRoot,
          storage,
          discussionId: discussion.id,
          signal: opts.signal,
        })
      : undefined;

    const verdict = await generateVerdict({
      discussion,
      aggregation,
      frame: discussion.frame,
      preMortem,
      settings,
      storage,
      discussionId: discussion.id,
      signal: opts.signal,
    });

    discussion.verdict = verdict;
    await storage.saveDiscussion(discussion);
    opts.onProgress?.({ stage: 'verdict_done', verdict });
    return verdict;
  } catch (error) {
    logger.warn('[finalize] verdict generation failed (non-blocking):', error);
    opts.onProgress?.({ stage: 'verdict_failed', error: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
}

async function maybeGenerateVerdict(opts: FinalizeConclusionOptions): Promise<void> {
  const { discussion, settings } = opts;
  const di = settings.decisionIntelligence;
  if (di?.enabled === false) return;
  if (di?.verdict === false) return;
  if (discussion.verdict && !opts.forceVerdict) return;
  if (discussion.rounds.length === 0) return;
  await generateAndPersistVerdict(opts);
}

async function maybeAutoCreateDecision(opts: FinalizeConclusionOptions): Promise<void> {
  const { discussion, settings, storage } = opts;
  const di = settings.decisionIntelligence;
  if (di?.enabled === false) return;
  if (di?.autoCreateDecision === false) return;
  if (!discussion.verdict) return;
  try {
    const result = await ensureDecisionForDiscussion(storage, discussion);
    if (result?.created) opts.onProgress?.({ stage: 'decision_created', decision: result.decision });
  } catch (error) {
    logger.warn('[finalize] auto-create decision failed (non-blocking):', error);
  }
}

async function ensureSummary(
  discussion: Discussion,
  members: AdvisoryBoardMember[],
  settings: AppSettings,
  storage: StorageService,
): Promise<void> {
  if (!settings.autoSummarization) return;
  if (discussion.summary) return;
  if (discussion.rounds.length === 0) return;
  try {
    discussion.summary = await summarizeDiscussion({ discussion, members, settings, storage, discussionId: discussion.id });
    await storage.saveDiscussion(discussion);
  } catch (error) {
    logger.warn('[finalize] summarize failed (non-blocking):', error);
  }
}

/**
 * Auto-ingest a concluded discussion into the Knowledge Wiki. Wrapped in
 * try/catch — a failed ingest never blocks discussion completion.
 * Reference: docs/development/KNOWLEDGE_WIKI.md §16.
 */
async function maybeAutoIngest(
  discussion: Discussion,
  members: AdvisoryBoardMember[],
  settings: AppSettings,
  storage: StorageService,
): Promise<void> {
  void members;
  if (settings.knowledgeWiki?.enabled === false) return;
  if (settings.knowledgeWiki?.autoIngestDiscussions === false) return;
  try {
    const root = storage.getWorkspaceRoot();
    const p = paths(root);
    if (!existsSync(p.wiki) || !existsSync(p.wikiKnowledge)) return; // no wiki = no auto-ingest

    const workspace = resolveWorkspace({ override: storage.getWorkspaceId() });
    // Override root in case the env doesn't match (storage knows the truth).
    workspace.root = root;

    await ingestDiscussionRaw({ discussion, workspace, settings, storage });
  } catch (error) {
    logger.warn('[finalize] discussion ingest failed (non-blocking):', error);
  }
}

/** Each member's most recent response (later rounds supersede earlier ones). */
export function latestResponsePerMember(d: Discussion): Response[] {
  const byMember = new Map<string, Response>();
  for (const r of d.responses) {
    const prev = byMember.get(r.memberId);
    if (!prev || r.turnNumber >= prev.turnNumber) byMember.set(r.memberId, r);
  }
  return [...byMember.values()];
}
