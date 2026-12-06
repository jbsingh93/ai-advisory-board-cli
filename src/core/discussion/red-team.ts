/**
 * Red-team / pre-mortem pass (Phase 9 Gap 1 — DECISION_INTELLIGENCE.md §3.2).
 *
 * A SEPARATE ephemeral agent (cross-agent per C4 — never a member self-critiquing;
 * intrinsic self-correction is evidence-negative). Runs after the final round,
 * before the Verdict, on the research model with thinking HIGH and web/wiki
 * access so its failure modes are SUBSTANTIATED, not ungrounded doom.
 *
 * Three jobs:
 *   - prospective hindsight ("it's 12 months out and this failed — why?")
 *   - the strongest case AGAINST the leading recommendation (steelman opposition)
 *   - a Key Assumptions Check (tag each load-bearing assumption solid/caveated/unsupported)
 *
 * Never throws — a flaky call degrades to `undefined` so the Verdict still runs.
 */
import { join } from 'node:path';
import { runClaude, extractText } from '../../llm/claude-code-runner.js';
import { logger } from '../logger.js';
import { nowIso } from '../utils.js';
import { safeParseJSONWithSchema } from '../parsing/safe-json.js';
import { preMortemPayloadSchema } from '../parsing/llm-response-schemas.js';
import { pickThinking } from './thinking.js';
import { logDiscussionUsage } from './usage-log.js';
import type {
  AggregationResult,
  AppSettings,
  DiscussionFrame,
  PreMortem,
  Response,
  StorageService,
} from '../../storage/types.js';

export interface RedTeamOptions {
  question: string;
  responses: Response[];
  aggregation: AggregationResult;
  frame?: DiscussionFrame;
  settings: AppSettings;
  /** Workspace root (grants wiki Read/Grep/Glob via --add-dir). */
  workspaceRoot?: string;
  /** Where .claude/agents/ lives; the agent's cwd. */
  projectRoot?: string;
  signal?: AbortSignal;
  storage?: StorageService;
  discussionId?: string;
}

const RED_TEAM_TOOLS = ['WebSearch', 'WebFetch', 'Read', 'Grep', 'Glob'];
const PER_RESPONSE_CAP = 2500;

export async function runRedTeam(opts: RedTeamOptions): Promise<PreMortem | undefined> {
  const leading = opts.aggregation.winningStance || opts.aggregation.surprisinglyPopularStance || '(the board\'s leading recommendation)';
  const prompt = buildRedTeamPrompt(opts, leading);
  const dial = pickThinking({ role: 'redteam', settings: opts.settings, doorType: opts.frame?.doorType });

  try {
    const result = await runClaude({
      prompt,
      model: dial.model,
      thinking: dial.thinking,
      effort: dial.effort,
      allowedTools: RED_TEAM_TOOLS,
      cwd: opts.projectRoot,
      addDirs: opts.workspaceRoot ? [opts.workspaceRoot] : undefined,
      maxBudgetUsd: opts.settings.perCallBudgetUsd,
      signal: opts.signal,
      timeoutMs: 300_000,
    });
    if (opts.storage) {
      logDiscussionUsage(opts.storage, {
        discussionId: opts.discussionId,
        operationType: 'red_team',
        model: typeof dial.model === 'string' ? dial.model : 'opus',
        usage: result.json?.usage,
        costUsd: result.json?.cost_usd ?? 0,
      });
    }
    const parsed = safeParseJSONWithSchema(extractText(result), preMortemPayloadSchema);
    if (parsed.success) {
      return finalizePreMortem(parsed.data);
    }
    logger.warn(`[red-team] parse failed (${parsed.success ? '' : parsed.error}); skipping pre-mortem.`);
  } catch (error) {
    logger.warn('[red-team] call failed; skipping pre-mortem:', error);
  }
  return undefined;
}

function buildRedTeamPrompt(opts: RedTeamOptions, leading: string): string {
  const transcript = opts.responses
    .map((r) => {
      const body = r.content.length > PER_RESPONSE_CAP ? `${r.content.slice(0, PER_RESPONSE_CAP)} […]` : r.content;
      const rec = r.structuredData?.recommendation ? ` (recommends: ${r.structuredData.recommendation})` : '';
      return `**${r.memberName}**${rec}:\n${body}`;
    })
    .join('\n\n');

  const lines: string[] = [
    'You are the red team for an advisory-board decision. You did NOT take part in the deliberation — your role is to attack the emerging recommendation hard enough that, if it survives, the board can trust it.',
    '',
    '## The decision',
    `"${opts.question.trim()}"`,
  ];
  if (opts.frame?.decision) {
    lines.push('', `Reframed: ${opts.frame.decision}`);
  }
  lines.push(
    '',
    '## The leading recommendation (your target)',
    leading,
    '',
    '## What the board said',
    transcript || '(no responses)',
  );
  if (opts.workspaceRoot) {
    const dir = join(opts.workspaceRoot, 'wiki').replace(/\\/g, '/');
    lines.push(
      '',
      '## Grounding',
      `The user's Knowledge Wiki is at \`${dir}\`. Grep/Read it for relevant facts. Use web search to check time-sensitive or checkable claims. Substantiate each failure mode — no ungrounded doom.`,
    );
  }
  lines.push(
    '',
    '## What to produce',
    '- Prospective hindsight: assume it is 12 months from now and acting on the leading recommendation went badly. Working back from that failure, identify the most plausible causes. For each: a concrete mitigation and the earliest warning signpost that would tell you it is happening.',
    '- Key Assumptions Check: list the load-bearing assumptions the recommendation rests on; tag each "solid", "caveated", or "unsupported".',
    '- The single strongest case AGAINST the leading recommendation (steelman the opposition).',
    '',
    '## Output contract',
    'Return ONLY a raw JSON object — no fences, no commentary. Start with `{`, end with `}`.',
    '',
    '{',
    '  "failureModes": [',
    '    { "mode": "what goes wrong", "mitigation": "how to reduce it", "earlyWarningSignpost": "the first observable sign" }',
    '  ],',
    '  "keyAssumptions": [',
    '    { "assumption": "…", "status": "solid" | "caveated" | "unsupported" }',
    '  ],',
    '  "strongestCounterCase": "the best argument against the leading recommendation"',
    '}',
  );
  return lines.join('\n');
}

function finalizePreMortem(parsed: Record<string, unknown>): PreMortem {
  const failureModes = Array.isArray(parsed.failureModes)
    ? parsed.failureModes
        .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
        .map((m) => ({
          mode: str(m.mode),
          mitigation: str(m.mitigation),
          earlyWarningSignpost: str(m.earlyWarningSignpost),
        }))
        .filter((m) => m.mode.length > 0)
    : [];
  const keyAssumptions = Array.isArray(parsed.keyAssumptions)
    ? parsed.keyAssumptions
        .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object')
        .map((a) => ({
          assumption: str(a.assumption),
          status: (a.status === 'solid' || a.status === 'caveated' || a.status === 'unsupported'
            ? a.status
            : 'caveated') as 'solid' | 'caveated' | 'unsupported',
        }))
        .filter((a) => a.assumption.length > 0)
    : [];
  return {
    failureModes,
    keyAssumptions,
    strongestCounterCase: str(parsed.strongestCounterCase),
    generatedAt: nowIso(),
  };
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
