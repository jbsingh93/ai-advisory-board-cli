/**
 * Stakes-gated thinking dial (Phase 9 — DECISION_INTELLIGENCE.md §1.2).
 *
 * Extended thinking is non-monotonic: it helps the analytic core (verdict
 * synthesis, red-team) but can DEGRADE classification (frame/gate/aggregation
 * are cheap labelling tasks — overthinking flips correct answers, CoT amplifies
 * bias). So we spend reasoning effort where it pays and withhold it where it
 * doesn't, and we scale member effort by reversibility (one-way doors warrant
 * more deliberation).
 *
 * The returned `effort` maps to `claude --effort`; the runner probes the
 * installed build and silently drops it if unsupported.
 */
import type { AppSettings, ClaudeModel, ClaudeModelAlias } from '../../storage/types.js';

export type ThinkingRole = 'frame' | 'member' | 'aggregate' | 'redteam' | 'verdict' | 'gate';

export interface ThinkingChoice {
  /** Model alias or full id to pass to `claude --model`. */
  model: ClaudeModelAlias | ClaudeModel | string;
  /** Whether to allow a reasoning-effort override at all. */
  thinking: 'adaptive' | 'off';
  /** Effort level (only meaningful when thinking === 'adaptive'). */
  effort?: 'low' | 'medium' | 'high';
}

export interface PickThinkingOptions {
  role: ThinkingRole;
  settings: AppSettings;
  /** Reversibility of the decision (drives member effort). */
  doorType?: 'one-way' | 'two-way';
  /** Whether the domain has fast, valid feedback (reserved for future tuning). */
  domainValidity?: 'kind' | 'wicked';
}

function modelString(value: ClaudeModelAlias | ClaudeModel | undefined): string {
  return typeof value === 'string' ? value : 'inherit';
}

/**
 * Pick the model + reasoning effort for one role in the decision pipeline.
 *
 *   frame / gate / aggregate → fast model, thinking OFF (classification)
 *   member                   → primary model, adaptive medium (high on one-way doors)
 *   redteam                  → research model, adaptive high (the adversarial core)
 *   verdict                  → verdict model, adaptive at the configured effort
 */
export function pickThinking(opts: PickThinkingOptions): ThinkingChoice {
  const { role, settings } = opts;
  const di = settings.decisionIntelligence;

  switch (role) {
    case 'frame':
    case 'gate':
    case 'aggregate':
      return { model: modelString(settings.fastModel), thinking: 'off' };

    case 'member':
      return {
        model: modelString(settings.primaryModel),
        thinking: 'adaptive',
        effort: opts.doorType === 'one-way' ? 'high' : 'medium',
      };

    case 'redteam':
      return { model: modelString(settings.researchModel), thinking: 'adaptive', effort: 'high' };

    case 'verdict':
      return {
        model: modelString(di?.verdictModel ?? settings.researchModel),
        thinking: 'adaptive',
        effort: di?.verdictThinkingEffort ?? 'high',
      };

    default:
      return { model: modelString(settings.primaryModel), thinking: 'off' };
  }
}
