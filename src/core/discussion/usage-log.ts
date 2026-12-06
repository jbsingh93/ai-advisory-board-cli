/**
 * Shared fire-and-forget token-usage logger for the Decision Intelligence
 * pipeline calls (frame / red-team / verdict). Mirrors the per-file helpers in
 * `summarize.ts` / `aggregate.ts` but centralized so the Phase 9 calls don't
 * each re-implement the envelope math. Never throws — a storage hiccup must
 * never break a discussion.
 */
import { logger } from '../logger.js';
import { generateUUID, nowIso } from '../utils.js';
import type { StorageService, TokenUsageLog } from '../../storage/types.js';

export interface UsageInput {
  discussionId?: string;
  operationType: string;
  model: string;
  usage:
    | {
        input_tokens?: number;
        output_tokens?: number;
        cache_creation_input_tokens?: number;
        cache_read_input_tokens?: number;
      }
    | undefined;
  costUsd: number;
}

export function logDiscussionUsage(storage: StorageService, input: UsageInput): void {
  const promptTokenCount =
    (input.usage?.input_tokens ?? 0) +
    (input.usage?.cache_creation_input_tokens ?? 0) +
    (input.usage?.cache_read_input_tokens ?? 0);
  const candidatesTokenCount = input.usage?.output_tokens ?? 0;
  const log: TokenUsageLog = {
    id: generateUUID(),
    discussionId: input.discussionId,
    feature: 'discussions',
    operationType: input.operationType,
    model: input.model,
    tokens: {
      promptTokenCount,
      candidatesTokenCount,
      cacheReadTokens: input.usage?.cache_read_input_tokens,
      cacheCreationTokens: input.usage?.cache_creation_input_tokens,
      totalTokenCount: promptTokenCount + candidatesTokenCount,
    },
    costUsd: input.costUsd,
    createdAt: nowIso(),
  };
  storage.appendTokenUsageLog(log).catch((err) => {
    logger.debug(`[${input.operationType}] token-usage log failed (non-blocking):`, err);
  });
}
