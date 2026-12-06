import type { AppSettings, Decision, StorageService } from '../../storage/types.js';
import { maybeEnqueueUserInput } from '../knowledge/ingest-queue.js';
import { generateUUID, nowIso } from '../utils.js';
import { UserError } from '../errors.js';
import { buildCalibrationRecord, outcomeToBinary, type DecisionOutcome, type ScorableDecisionOutcome } from './scoring.js';

export async function resolveDecisionByIdOrPrefix(storage: StorageService, id: string): Promise<Decision | null> {
  const direct = await storage.loadDecisionById(id);
  if (direct) return direct;
  const all = await storage.loadDecisions();
  const matches = all.filter((d) => d.id.startsWith(id));
  if (matches.length === 1) return matches[0]!;
  return null;
}

export async function recordDecision(opts: {
  storage: StorageService;
  decision: Decision;
  decisionText: string;
}): Promise<Decision> {
  const now = nowIso();
  const updated: Decision = {
    ...opts.decision,
    decisionText: opts.decisionText.trim(),
    status: opts.decision.status === 'resolved' ? opts.decision.status : 'acted',
    decidedAt: opts.decision.decidedAt ?? now,
    updatedAt: now,
  };
  await opts.storage.updateDecision(updated);
  return updated;
}

export async function resolveDecisionOutcome(opts: {
  storage: StorageService;
  settings: AppSettings;
  decision: Decision;
  outcome: DecisionOutcome;
  notes?: string;
}): Promise<{ decision: Decision; calibrationRecord?: import('../../storage/types.js').CalibrationRecord }> {
  if (opts.decision.status === 'resolved') {
    // Resolving twice would append a second calibration record for the same
    // decision and count it double in every Brier average.
    throw new UserError(
      `Decision ${opts.decision.id.slice(0, 8)} is already resolved (${opts.decision.outcome ?? 'no outcome'}).`,
      'An outcome is recorded once. Add context to the decision notes instead.',
    );
  }
  const now = nowIso();
  const previousQuality = opts.decision.decisionQualityRating;
  const base: Decision = {
    ...opts.decision,
    status: 'resolved',
    outcome: opts.outcome,
    outcomeNotes: opts.notes,
    resolvedAt: now,
    updatedAt: now,
  };

  let updated = base;
  let calibrationRecord: import('../../storage/types.js').CalibrationRecord | undefined;
  // Only decisions that carried a forecast are scored. A decision without one
  // (e.g. from the decision coach) would otherwise count as a 50% forecast and
  // drag every calibration number toward chance.
  if (outcomeToBinary(opts.outcome) !== undefined && base.confidenceAtDecision) {
    const discussion = base.source.discussionId ? await opts.storage.loadDiscussionById(base.source.discussionId) : null;
    const scored = buildCalibrationRecord({
      decision: base,
      discussion,
      outcome: opts.outcome as ScorableDecisionOutcome,
      createdAt: now,
    });
    updated = { ...base, ...scored.decisionPatch };
    calibrationRecord = scored.record;
    await opts.storage.appendCalibrationRecord(calibrationRecord);
  }

  // Anti-resulting: process quality is captured at decision time and survives resolve.
  updated.decisionQualityRating = previousQuality;
  await opts.storage.updateDecision(updated);

  maybeIngestDecisionOutcome({
    decision: updated,
    settings: opts.settings,
    storage: opts.storage,
    calibrationRecord,
  });

  return { decision: updated, calibrationRecord };
}

function maybeIngestDecisionOutcome(opts: {
  decision: Decision;
  settings: AppSettings;
  storage: StorageService;
  calibrationRecord?: import('../../storage/types.js').CalibrationRecord;
}): void {
  const di = opts.settings.decisionIntelligence;
  if (di?.enabled === false) return;
  if (di?.feedOutcomesToWiki === false) return;
  if (!opts.decision.outcome) return;

  const lines = [
    `Decision: ${opts.decision.decisionText}`,
    `Outcome: ${opts.decision.outcome}`,
    opts.decision.outcomeNotes ? `Outcome notes: ${opts.decision.outcomeNotes}` : '',
    `Door type: ${opts.decision.doorType}`,
    opts.decision.confidenceAtDecision
      ? `Forecast at decision: ${opts.decision.confidenceAtDecision.panelProbability}% (${opts.decision.confidenceAtDecision.verbalBand})`
      : '',
    typeof opts.decision.decisionQualityRating === 'number'
      ? `Decision quality rating at decision time: ${opts.decision.decisionQualityRating}/100`
      : '',
    typeof opts.decision.brierScore === 'number' ? `Brier score: ${opts.decision.brierScore}` : '',
    opts.calibrationRecord ? `Calibration record: ${opts.calibrationRecord.id}` : '',
  ].filter(Boolean);

  maybeEnqueueUserInput({
    text: lines.join('\n'),
    kind: 'decision_outcome',
    settings: opts.settings,
    storage: opts.storage,
    discussionId: opts.decision.source.discussionId,
    coachSessionId: opts.decision.source.decisionSessionId,
    eventId: generateUUID(),
  });
}
