/**
 * `aab blindspots` — the user's known blind spots (Dalio, Life 3.6c: write them
 * down and keep them where you can see them). The decision coach checks every
 * situation against this list and names one only when it is plausibly at play.
 *
 *   aab blindspots list
 *   aab blindspots add "<blind spot>" [--evidence "<where it showed up>"]
 *   aab blindspots edit <id> ["<text>"] [--evidence "<...>"]
 *   aab blindspots remove <id>
 */
import { Command } from 'commander';
import { closeContext, openContext } from './_context.js';
import { c } from '../ui/colors.js';
import { UserError } from '../core/errors.js';
import { generateUUID, nowIso } from '../core/utils.js';
import type { BlindSpot } from '../storage/types.js';

export function registerBlindSpotsCommand(program: Command): void {
  const cmd = program
    .command('blindspots')
    .alias('blind-spots')
    .description('your known blind spots; the decision coach checks each situation against them');

  cmd
    .command('list')
    .description('list blind spots')
    .action(async () => {
      const ctx = await openContext(cmd, { lock: false });
      try {
        const list = await ctx.storage.loadBlindSpots();
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ blindSpots: list }, null, 2) + '\n');
          return;
        }
        if (list.length === 0) {
          process.stdout.write(c.hint('No blind spots written down yet. Add one with `aab blindspots add "<text>"`.\n'));
          return;
        }
        for (const b of list) {
          process.stdout.write(`${b.id.slice(0, 8)}  ${b.text}\n`);
          if (b.evidence) process.stdout.write(c.hint(`          seen: ${b.evidence}\n`));
        }
      } finally {
        await closeContext(ctx);
      }
    });

  cmd
    .command('add <text>')
    .description('write down a blind spot')
    .option('--evidence <text>', 'where it showed up (keeps it grounded in a real case)')
    .action(async (text: string, opts: { evidence?: string }) => {
      const ctx = await openContext(cmd);
      try {
        const trimmed = text.trim();
        if (!trimmed) throw new UserError('The blind spot text is empty.');
        const list = await ctx.storage.loadBlindSpots();
        const now = nowIso();
        const item: BlindSpot = {
          id: generateUUID(),
          text: trimmed,
          evidence: opts.evidence?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        };
        await ctx.storage.saveBlindSpots([...list, item]);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ blindSpot: item }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Added ${item.id.slice(0, 8)}. The coach checks it from the next turn.\n`);
      } finally {
        await closeContext(ctx);
      }
    });

  cmd
    .command('edit <id> [text]')
    .description('change the text or evidence of a blind spot')
    .option('--evidence <text>', 'where it showed up ("" clears it)')
    .action(async (id: string, text: string | undefined, opts: { evidence?: string }) => {
      const ctx = await openContext(cmd);
      try {
        const list = await ctx.storage.loadBlindSpots();
        const target = findBlindSpot(list, id);
        const updated: BlindSpot = {
          ...target,
          text: text?.trim() || target.text,
          evidence: opts.evidence !== undefined ? opts.evidence.trim() || undefined : target.evidence,
          updatedAt: nowIso(),
        };
        await ctx.storage.saveBlindSpots(list.map((b) => (b.id === target.id ? updated : b)));
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ blindSpot: updated }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Updated ${target.id.slice(0, 8)}.\n`);
      } finally {
        await closeContext(ctx);
      }
    });

  cmd
    .command('remove <id>')
    .description('remove a blind spot')
    .action(async (id: string) => {
      const ctx = await openContext(cmd);
      try {
        const list = await ctx.storage.loadBlindSpots();
        const target = findBlindSpot(list, id);
        await ctx.storage.saveBlindSpots(list.filter((b) => b.id !== target.id));
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ removed: target.id }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Removed ${target.id.slice(0, 8)}.\n`);
      } finally {
        await closeContext(ctx);
      }
    });
}

function findBlindSpot(list: BlindSpot[], id: string): BlindSpot {
  const exact = list.find((b) => b.id === id);
  if (exact) return exact;
  const matches = id.length >= 4 ? list.filter((b) => b.id.startsWith(id)) : [];
  if (matches.length === 1) return matches[0]!;
  if (matches.length > 1) throw new UserError(`Several blind spots match "${id}"`, 'Use more of the id.');
  throw new UserError(`No blind spot matches "${id}"`, 'Run `aab blindspots list`.');
}
