/**
 * Frame pass (Phase 9 Gap 1 — DECISION_INTELLIGENCE.md §3.1).
 *
 * One-shot `claude -p` on the fast model (thinking OFF — it's classification)
 * run BEFORE round 1. Restates the decision crisply, surfaces the real
 * alternatives + criteria, and classifies reversibility (`doorType`) and domain
 * validity (`kind`/`wicked`). This catches the #1 Decision-Quality failure
 * (solving the wrong problem), feeds the stakes-gated thinking dial, and drives
 * the wicked-domain confidence discount downstream.
 *
 * Never throws — a flaky call degrades to a deterministic fallback so the
 * discussion always starts.
 */
import { runClaude, extractText } from '../../llm/claude-code-runner.js';
import { logger } from '../logger.js';
import { nowIso } from '../utils.js';
import { safeParseJSONWithSchema } from '../parsing/safe-json.js';
import { discussionFramePayloadSchema } from '../parsing/llm-response-schemas.js';
import { pickThinking } from './thinking.js';
import { logDiscussionUsage } from './usage-log.js';
import type { AppSettings, DiscussionFrame, StorageService } from '../../storage/types.js';

export interface FramePassOptions {
  question: string;
  settings: AppSettings;
  signal?: AbortSignal;
  storage?: StorageService;
  discussionId?: string;
}

export async function runFramePass(opts: FramePassOptions): Promise<DiscussionFrame> {
  const prompt = buildFramePrompt(opts.question);
  const dial = pickThinking({ role: 'frame', settings: opts.settings });

  try {
    const result = await runClaude({
      prompt,
      model: dial.model,
      thinking: dial.thinking,
      effort: dial.effort,
      allowedTools: [],
      maxTurns: 1,
      maxBudgetUsd: opts.settings.perCallBudgetUsd,
      signal: opts.signal,
      timeoutMs: 90_000,
    });
    if (opts.storage) {
      logDiscussionUsage(opts.storage, {
        discussionId: opts.discussionId,
        operationType: 'frame',
        model: typeof dial.model === 'string' ? dial.model : 'haiku',
        usage: result.json?.usage,
        costUsd: result.json?.cost_usd ?? 0,
      });
    }
    const parsed = safeParseJSONWithSchema(extractText(result), discussionFramePayloadSchema);
    if (parsed.success) {
      return finalizeFrame(parsed.data, opts.question);
    }
    logger.warn(`[frame] parse failed (${parsed.success ? '' : parsed.error}); using deterministic fallback.`);
  } catch (error) {
    logger.warn('[frame] call failed; using deterministic fallback:', error);
  }
  return deterministicFrame(opts.question);
}

function buildFramePrompt(question: string): string {
  return [
    'You are framing a business decision before an advisory board deliberates on it. Your job is to state the real decision precisely, not to answer it.',
    '',
    '## The question as asked',
    `"${question.trim()}"`,
    '',
    '## What to produce',
    '- decision: the underlying decision restated in one crisp sentence (the real choice, not the surface wording).',
    '- alternatives: 3-7 genuinely distinct options. If the question is phrased as a false binary, add the missing options.',
    '- criteria: what a good answer optimizes for (the factors that actually matter here).',
    '- heldFixed: constraints taken as given for this decision.',
    '- domainValidity: "kind" if outcomes give fast, valid feedback that makes expertise reliable; "wicked" if feedback is slow, noisy, or absent.',
    '- doorType: "one-way" if the decision is hard/expensive to reverse; "two-way" if it can be undone cheaply (Bezos).',
    '- horizon: the time horizon the decision plays out over, if discernible (optional).',
    '',
    '## Output contract',
    'Return ONLY a raw JSON object — no fences, no commentary. Start with `{`, end with `}`.',
    '',
    '{',
    '  "decision": "…",',
    '  "alternatives": ["…"],',
    '  "criteria": ["…"],',
    '  "heldFixed": ["…"],',
    '  "domainValidity": "kind" | "wicked",',
    '  "doorType": "one-way" | "two-way",',
    '  "horizon": "…"',
    '}',
  ].join('\n');
}

function finalizeFrame(parsed: Record<string, unknown>, question: string): DiscussionFrame {
  const decision = typeof parsed.decision === 'string' && parsed.decision.trim() ? parsed.decision.trim() : question.trim();
  const alternatives = asStringArray(parsed.alternatives);
  const criteria = asStringArray(parsed.criteria);
  const heldFixed = asStringArray(parsed.heldFixed);
  const domainValidity = parsed.domainValidity === 'kind' ? 'kind' : 'wicked';
  const doorType = parsed.doorType === 'one-way' ? 'one-way' : 'two-way';
  const horizon = typeof parsed.horizon === 'string' && parsed.horizon.trim() ? parsed.horizon.trim() : undefined;
  return {
    decision,
    alternatives,
    criteria,
    heldFixed,
    domainValidity,
    doorType,
    horizon,
    generatedAt: nowIso(),
  };
}

/** Conservative fallback: take the question at face value, assume the riskier defaults. */
export function deterministicFrame(question: string): DiscussionFrame {
  return {
    decision: question.trim(),
    alternatives: [],
    criteria: [],
    heldFixed: [],
    // Default to the assumptions that earn MORE scrutiny, not less: a wicked
    // domain (discount confidence) and a two-way door (cheaper default).
    domainValidity: 'wicked',
    doorType: 'two-way',
    generatedAt: nowIso(),
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === 'string' ? v.trim() : String(v ?? '').trim()))
    .filter((s) => s.length > 0);
}
