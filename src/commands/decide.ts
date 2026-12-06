/**
 * `aab decide` — first-class decision portfolio, outcomes, and calibration.
 */
import { Command } from 'commander';
import { closeContext, openContext } from './_context.js';
import { c } from '../ui/colors.js';
import { UserError } from '../core/errors.js';
import { applyDecisionContext, ensureDecisionForDiscussion } from '../core/decisions/promote.js';
import {
  addDecisionContextOptions,
  decisionContextFromFlags,
  principleTitles,
  type DecisionContextFlags,
} from '../core/decisions/decision-context.js';
import { recordDecision, resolveDecisionByIdOrPrefix, resolveDecisionOutcome } from '../core/decisions/lifecycle.js';
import { summarizeCalibration } from '../core/decisions/scoring.js';
import { shortId } from '../ui/render-discussion.js';
import type { Decision, Discussion, Principle, StorageService } from '../storage/types.js';

const OUTCOMES = ['succeeded', 'partial', 'failed', 'learning'] as const;
type Outcome = (typeof OUTCOMES)[number];

export function registerDecideCommand(program: Command): void {
  const decide = program.command('decide').description('track decisions, outcomes, and calibration');
  registerList(decide);
  registerShow(decide);
  registerRecord(decide);
  registerOutcome(decide);
  registerFromDiscussion(decide);
  registerReview(decide);
  registerCalibration(decide);
}

function registerList(parent: Command): void {
  parent
    .command('list')
    .description('list the decision portfolio')
    .option('--status <status>', 'open | acted | resolved')
    .action(async (opts: { status?: Decision['status'] }) => {
      const ctx = await openContext(parent, { lock: false });
      try {
        const all = await ctx.storage.loadDecisions();
        const decisions = opts.status ? all.filter((d) => d.status === opts.status) : all;
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ decisions }, null, 2) + '\n');
          return;
        }
        if (decisions.length === 0) {
          process.stdout.write(c.hint('No decisions tracked yet.\n'));
          return;
        }
        for (const d of decisions) process.stdout.write(renderDecisionRow(d) + '\n');
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerShow(parent: Command): void {
  parent
    .command('show <id>')
    .description('show one decision')
    .action(async (id: string) => {
      const ctx = await openContext(parent, { lock: false });
      try {
        const decision = await resolveDecisionByIdOrPrefix(ctx.storage, id);
        if (!decision) throw new UserError(`No decision matches "${id}"`);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ decision }, null, 2) + '\n');
          return;
        }
        process.stdout.write(renderDecisionDetail(decision, await ctx.storage.loadPrinciples()));
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerRecord(parent: Command): void {
  addDecisionContextOptions(
    parent
      .command('record <id> <decisionText>')
      .description('mark an open decision as acted; add the criteria and principles it rests on'),
  ).action(async (id: string, decisionText: string, flags: DecisionContextFlags) => {
      const ctx = await openContext(parent);
      try {
        const decision = await resolveDecisionByIdOrPrefix(ctx.storage, id);
        if (!decision) throw new UserError(`No decision matches "${id}"`);
        const input = decisionContextFromFlags(flags, await ctx.storage.loadPrinciples());
        const recorded = await recordDecision({ storage: ctx.storage, decision, decisionText });
        const updated = applyDecisionContext(recorded, input);
        await ctx.storage.updateDecision(updated);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ decision: updated }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Recorded ${shortId(updated.id)} as acted.\n`);
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerOutcome(parent: Command): void {
  parent
    .command('outcome <id> <outcome>')
    .description('resolve a decision and append calibration')
    .option('--notes <text>', 'outcome notes')
    .action(async (id: string, outcomeRaw: string, opts: { notes?: string }) => {
      const ctx = await openContext(parent);
      try {
        const outcome = outcomeRaw.toLowerCase() as Outcome;
        if (!OUTCOMES.includes(outcome)) throw new UserError(`Outcome must be one of: ${OUTCOMES.join(', ')}`);
        const decision = await resolveDecisionByIdOrPrefix(ctx.storage, id);
        if (!decision) throw new UserError(`No decision matches "${id}"`);
        const settings = await ctx.storage.loadSettings();
        const result = await resolveDecisionOutcome({
          storage: ctx.storage,
          settings,
          decision,
          outcome,
          notes: opts.notes,
        });
        if (ctx.json) {
          process.stdout.write(JSON.stringify(result, null, 2) + '\n');
          return;
        }
        const score = typeof result.decision.brierScore === 'number' ? ` Brier ${result.decision.brierScore}.` : ' Learning outcome excluded from scoring.';
        process.stdout.write(`${c.ok('✓')} Resolved ${shortId(result.decision.id)} as ${outcome}.${score}\n`);
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerFromDiscussion(parent: Command): void {
  addDecisionContextOptions(
    parent
      .command('from-discussion <id>')
      .description('promote a discussion verdict into an open Decision (with its criteria and principles)'),
  ).action(async (id: string, flags: DecisionContextFlags) => {
      const ctx = await openContext(parent);
      try {
        const discussion = await resolveDiscussion(ctx.storage, id);
        if (!discussion.verdict) {
          throw new UserError('Discussion has no Board Verdict to promote.', 'Run `aab discuss verdict <id>` first.');
        }
        const input = decisionContextFromFlags(flags, await ctx.storage.loadPrinciples());
        const result = await ensureDecisionForDiscussion(ctx.storage, discussion, input);
        if (!result) throw new UserError('Could not promote discussion verdict.');
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ decision: result.decision, created: result.created }, null, 2) + '\n');
          return;
        }
        const verb = result.created ? 'Created' : 'Updated';
        process.stdout.write(`${c.ok('✓')} ${verb} decision ${shortId(result.decision.id)}. Review due ${result.decision.reviewDueAt?.slice(0, 10) ?? 'n/a'}.\n`);
        printMissingContext(result.decision);
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerReview(parent: Command): void {
  parent
    .command('review')
    .description('list open/acted decisions past reviewDueAt')
    .action(async () => {
      const ctx = await openContext(parent, { lock: false });
      try {
        const now = new Date().toISOString();
        const due = (await ctx.storage.loadDecisions()).filter((d) => d.status !== 'resolved' && d.reviewDueAt && d.reviewDueAt <= now);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ decisions: due }, null, 2) + '\n');
          return;
        }
        if (due.length === 0) {
          process.stdout.write(c.hint('No decisions are due for review.\n'));
          return;
        }
        for (const d of due) process.stdout.write(renderDecisionRow(d) + '\n');
      } finally {
        await closeContext(ctx);
      }
    });
}

function registerCalibration(parent: Command): void {
  parent
    .command('calibration')
    .description('show Brier score, reliability buckets, and member calibration')
    .option('--since <yyyy-mm-dd>', 'only include records since this date')
    .action(async (opts: { since?: string }) => {
      const ctx = await openContext(parent, { lock: false });
      try {
        const records = await ctx.storage.loadCalibrationRecords({ since: opts.since });
        const summary = summarizeCalibration(records);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ summary, records }, null, 2) + '\n');
          return;
        }
        process.stdout.write(renderCalibration(summary));
      } finally {
        await closeContext(ctx);
      }
    });
}

async function resolveDiscussion(storage: StorageService, id: string): Promise<Discussion> {
  const direct = await storage.loadDiscussionById(id);
  if (direct) return direct;
  const matches = (await storage.loadDiscussions()).filter((d) => d.id.startsWith(id));
  if (matches.length === 0) throw new UserError(`No discussion matches "${id}"`);
  if (matches.length > 1) throw new UserError(`Multiple discussions match "${id}"`);
  return matches[0]!;
}

function renderDecisionRow(d: Decision): string {
  const conf = d.confidenceAtDecision ? ` ${d.confidenceAtDecision.verbalBand} ${d.confidenceAtDecision.panelProbability}%` : '';
  const due = d.reviewDueAt && d.status !== 'resolved' && d.reviewDueAt <= new Date().toISOString() ? ' review-due' : '';
  return `${shortId(d.id)}  ${d.status.padEnd(8)}  ${d.doorType.padEnd(7)}${conf.padEnd(18)}  ${d.title}${due ? c.warn(` (${due.trim()})`) : ''}`;
}

/** Nudge toward Dalio 5.9b when a decision is written down without its criteria. */
function printMissingContext(d: Decision): void {
  const missing: string[] = [];
  if (!d.criteria?.length) missing.push('criteria (--criterion)');
  if (!d.principleIds?.length) missing.push('principles (--principle)');
  if (missing.length > 0) {
    process.stdout.write(
      c.hint(`  No ${missing.join(' or ')} yet. Without them the outcome cannot be traced back to what you decided on.\n`),
    );
  }
}

function renderDecisionDetail(d: Decision, principles: Principle[] = []): string {
  const lines = [
    `${c.brand('Decision')} ${shortId(d.id)}`,
    `${c.hint('status:')} ${d.status}`,
    `${c.hint('title:')} ${d.title}`,
    `${c.hint('decision:')} ${d.decisionText}`,
    `${c.hint('door/domain:')} ${d.doorType} / ${d.domainValidity}`,
  ];
  if (d.confidenceAtDecision) lines.push(`${c.hint('forecast:')} ${d.confidenceAtDecision.panelProbability}% (${d.confidenceAtDecision.verbalBand})`);
  if (typeof d.decisionQualityRating === 'number') lines.push(`${c.hint('process quality:')} ${d.decisionQualityRating}/100`);
  if (d.reviewDueAt) lines.push(`${c.hint('review due:')} ${d.reviewDueAt.slice(0, 10)}`);
  if (d.outcome) lines.push(`${c.hint('outcome:')} ${d.outcome}${d.brierScore !== undefined ? ` · Brier ${d.brierScore}` : ''}`);
  if (d.outcomeNotes) lines.push(`${c.hint('notes:')} ${d.outcomeNotes}`);
  if (d.signalsToWatch.length > 0) lines.push(`${c.hint('signals:')} ${d.signalsToWatch.join('; ')}`);
  if (d.criteria?.length) lines.push(`${c.hint('criteria:')} ${d.criteria.join('; ')}`);
  if (d.principleIds?.length) lines.push(`${c.hint('principles:')} ${principleTitles(d.principleIds, principles).join('; ')}`);
  return lines.join('\n') + '\n';
}

function renderCalibration(summary: ReturnType<typeof summarizeCalibration>): string {
  const lines = [
    `${c.brand('Calibration')}`,
    `resolved scored decisions: ${summary.count}`,
    `Brier: ${summary.brier ?? 'n/a'}   Log score: ${summary.logScore ?? 'n/a'}   Velocity: ${summary.velocity}/30d`,
    '',
    'Reliability buckets:',
  ];
  for (const b of summary.buckets) {
    lines.push(`  ${b.label.padEnd(8)} n=${String(b.count).padEnd(3)} forecast=${Math.round(b.averageForecast)}% actual=${Math.round(b.actualRate * 100)}% brier=${b.brier}`);
  }
  lines.push('', 'Per-member calibration:');
  if (summary.perMember.length === 0) lines.push('  n/a');
  for (const m of summary.perMember) lines.push(`  ${m.memberName}: ${m.brier} (${m.count})`);
  return lines.join('\n') + '\n';
}
