/**
 * `aab principles` — Phase 2 principles surface.
 *
 *   aab principles list                              flat or --json; filters
 *   aab principles show <id|name>                    full detail
 *   aab principles add                               interactive or all-flags (incl. --trigger / --example, repeatable)
 *   aab principles edit <id|name>                    field-by-field interactive, or flags
 *   aab principles delete <id|name>                  with confirmation
 *   aab principles seed-starters                     re-seed 8 starters (no-op if any exist unless --force)
 *   aab principles explore [--principle <id|name>]   Socratic wizard (behavior → anti → triggers → examples → priority) + review
 *   aab principles enrich                            which principles have empty fields, and fill them in
 *   aab principles session <start|reply|accept|skip|edit|show|save|list|discard>
 *                                                    the explorer one command at a time (no TTY needed)
 */
import { Command } from 'commander';
import { closeContext, openContext, type CommandContext } from './_context.js';
import { c } from '../ui/colors.js';
import { askConfirm, askSelect, askText } from '../ui/prompts.js';
import { spinner } from '../ui/spinner.js';
import { generateUUID, nowIso } from '../core/utils.js';
import { UserError } from '../core/errors.js';
import { STARTER_PRINCIPLES } from '../starter/starter-principles.js';
import {
  EXPLORER_STEPS,
  missingSteps,
  parseStepList,
  type ExplorerStep,
} from '../core/coach/principle-explorer.js';
import {
  acceptStep,
  createExplorerSession,
  currentStep,
  deleteExplorerSession,
  draftToPrinciple,
  editDraftField,
  listExplorerSessions,
  loadExplorerSession,
  runExplorerTurn,
  saveExplorerSession,
  skipStep,
  type ExplorerDraft,
  type ExplorerSession,
} from '../core/coach/explorer-session.js';
import type { AppSettings, Principle, PrincipleCategory } from '../storage/types.js';

const CATEGORIES: PrincipleCategory[] = ['life', 'work', 'relationships', 'health', 'finance', 'meta'];

const STEP_LABEL: Record<ExplorerStep, string> = {
  behavior: 'Behavior',
  antipattern: 'Anti-pattern',
  triggers: 'Trigger questions',
  examples: 'Examples',
  priority: 'Priority',
};

/** commander helper for repeatable options (`--trigger a --trigger b`). */
function collect(value: string, previous: string[] = []): string[] {
  return [...previous, value];
}

export function registerPrinciplesCommand(program: Command): void {
  const p = program.command('principles').description('manage decision-making principles');

  // --------------------------------------------------------------
  // list
  // --------------------------------------------------------------
  p.command('list')
    .description('list all principles')
    .option('--category <cat>', 'filter by category: ' + CATEGORIES.join(' | '))
    .option('--active', 'only active principles')
    .option('--inactive', 'only inactive principles')
    .action(async (opts: { category?: string; active?: boolean; inactive?: boolean }) => {
      const ctx = await openContext(p, { lock: false });
      try {
        let principles = await ctx.storage.loadPrinciples();
        if (opts.category) {
          if (!CATEGORIES.includes(opts.category as PrincipleCategory)) {
            throw new UserError(
              `Unknown category "${opts.category}"`,
              `Pick one of: ${CATEGORIES.join(', ')}`,
            );
          }
          principles = principles.filter((pp) => pp.category === opts.category);
        }
        if (opts.active) principles = principles.filter((pp) => pp.isActive);
        if (opts.inactive) principles = principles.filter((pp) => !pp.isActive);

        if (ctx.json) {
          process.stdout.write(JSON.stringify({ principles }, null, 2) + '\n');
          return;
        }
        if (principles.length === 0) {
          process.stdout.write(c.hint('  (no principles match — run `aab principles seed-starters` to seed defaults)\n'));
          return;
        }
        principles.sort((a, b) => b.priority - a.priority);
        for (const pp of principles) {
          const status = pp.isActive ? c.ok('active') : c.hint('inactive');
          const gaps = missingSteps(pp);
          const gapNote = gaps.length > 0 ? c.warn(` · missing: ${gaps.map((s) => STEP_LABEL[s].toLowerCase()).join(', ')}`) : '';
          process.stdout.write(
            `  [${c.cyan(String(pp.priority).padStart(2))}] ${c.bold(pp.title)} ` +
              c.hint(`· ${pp.category} · ${pp.id.slice(0, 8)}`) +
              ` ${status}${gapNote}\n`,
          );
          if (pp.description) process.stdout.write(c.hint(`        ${truncate(pp.description, 110)}\n`));
        }
      } finally {
        await closeContext(ctx);
      }
    });

  // --------------------------------------------------------------
  // show
  // --------------------------------------------------------------
  p.command('show <idOrTitle>')
    .description('show full principle detail')
    .action(async (idOrTitle: string) => {
      const ctx = await openContext(p, { lock: false });
      try {
        const principle = await resolvePrinciple(ctx.storage.loadPrinciples(), idOrTitle);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ principle, missing: missingSteps(principle) }, null, 2) + '\n');
          return;
        }
        renderPrincipleDetail(principle);
      } finally {
        await closeContext(ctx);
      }
    });

  // --------------------------------------------------------------
  // add
  // --------------------------------------------------------------
  p.command('add')
    .description('add a new principle (interactive, or pass every field as a flag)')
    .option('--title <title>')
    .option('--description <text>')
    .option('--category <cat>')
    .option('--priority <n>')
    .option('--behavior <text>')
    .option('--anti-pattern <text>')
    .option('--trigger <question>', 'a self-check question (repeat the flag for more)', collect)
    .option('--example <text>', 'a real situation where it applied (repeat the flag for more)', collect)
    .action(
      async (opts: {
        title?: string;
        description?: string;
        category?: string;
        priority?: string;
        behavior?: string;
        antiPattern?: string;
        trigger?: string[];
        example?: string[];
      }) => {
        const ctx = await openContext(p);
        try {
          // With a title on the command line we never prompt: missing optional
          // fields stay empty, so agents and scripts can call this without a TTY.
          const scripted = !!opts.title;
          const title = opts.title ?? (await askText('Title', { required: true }));
          const description = opts.description ?? (scripted ? '' : await askText('Description', { required: true }));
          const categoryRaw =
            opts.category ??
            (scripted
              ? 'work'
              : await askSelect<PrincipleCategory>(
                  'Category',
                  CATEGORIES.map((cat) => ({ name: cat, message: cat })),
                ));
          const category = normalizeCategory(categoryRaw);
          const priorityRaw = opts.priority ?? (scripted ? '5' : await askText('Priority (1-10)', { initial: '5' }));
          const priority = clampPriority(priorityRaw);
          const behavior =
            opts.behavior ??
            (scripted ? '' : await askText('Behavior (when and how to apply this)', { required: true }));
          const antiPattern =
            opts.antiPattern ??
            (scripted ? '' : await askText('Anti-pattern (what violating this looks like; optional)'));
          const triggerQuestions =
            opts.trigger ?? (scripted ? [] : await askList('Trigger question (a self-check: "Am I …?")'));
          const examples =
            opts.example ?? (scripted ? [] : await askList('Example (a real situation where it applied)'));

          const now = nowIso();
          const principle: Principle = {
            id: generateUUID(),
            category,
            title,
            description,
            behavior,
            antiPattern: antiPattern || undefined,
            triggerQuestions: nonEmptyList(triggerQuestions),
            priority,
            examples: nonEmptyList(examples),
            isActive: true,
            createdAt: now,
            updatedAt: now,
          };
          await ctx.storage.savePrinciple(principle);
          if (ctx.json) {
            process.stdout.write(JSON.stringify({ principle, missing: missingSteps(principle) }, null, 2) + '\n');
            return;
          }
          process.stdout.write(`${c.ok('✓')} Added principle ${c.bold(title)} (id ${principle.id.slice(0, 8)})\n`);
          printGapHint(principle);
        } finally {
          await closeContext(ctx);
        }
      },
    );

  // --------------------------------------------------------------
  // edit
  // --------------------------------------------------------------
  p.command('edit <idOrTitle>')
    .description('edit a principle (interactive, or only the fields you pass as flags)')
    .option('--active <bool>')
    .option('--title <title>')
    .option('--description <text>')
    .option('--category <cat>')
    .option('--priority <n>')
    .option('--behavior <text>')
    .option('--anti-pattern <text>')
    .option('--trigger <question>', 'replace the trigger questions (repeat the flag for more)', collect)
    .option('--add-trigger <question>', 'append a trigger question (repeatable)', collect)
    .option('--clear-triggers', 'remove all trigger questions')
    .option('--example <text>', 'replace the examples (repeat the flag for more)', collect)
    .option('--add-example <text>', 'append an example (repeatable)', collect)
    .option('--clear-examples', 'remove all examples')
    .action(
      async (
        idOrTitle: string,
        opts: {
          active?: string;
          title?: string;
          description?: string;
          category?: string;
          priority?: string;
          behavior?: string;
          antiPattern?: string;
          trigger?: string[];
          addTrigger?: string[];
          clearTriggers?: boolean;
          example?: string[];
          addExample?: string[];
          clearExamples?: boolean;
        },
      ) => {
        const ctx = await openContext(p);
        try {
          const principle = await resolvePrinciple(ctx.storage.loadPrinciples(), idOrTitle);
          const flagsTouched =
            !!opts.title ||
            !!opts.description ||
            !!opts.category ||
            !!opts.priority ||
            !!opts.behavior ||
            opts.antiPattern !== undefined ||
            !!opts.active ||
            !!opts.trigger ||
            !!opts.addTrigger ||
            !!opts.clearTriggers ||
            !!opts.example ||
            !!opts.addExample ||
            !!opts.clearExamples;

          const next: Principle = { ...principle };
          if (opts.title) next.title = opts.title;
          if (opts.description) next.description = opts.description;
          if (opts.category) next.category = normalizeCategory(opts.category);
          if (opts.priority) next.priority = clampPriority(opts.priority);
          if (opts.behavior) next.behavior = opts.behavior;
          if (opts.antiPattern !== undefined) next.antiPattern = opts.antiPattern.trim() || undefined;
          if (opts.active) next.isActive = opts.active === 'true' || opts.active === '1';
          if (opts.clearTriggers) next.triggerQuestions = undefined;
          if (opts.trigger) next.triggerQuestions = nonEmptyList(opts.trigger);
          if (opts.addTrigger) next.triggerQuestions = nonEmptyList([...(next.triggerQuestions ?? []), ...opts.addTrigger]);
          if (opts.clearExamples) next.examples = undefined;
          if (opts.example) next.examples = nonEmptyList(opts.example);
          if (opts.addExample) next.examples = nonEmptyList([...(next.examples ?? []), ...opts.addExample]);

          if (!flagsTouched) {
            next.title = await askText('Title', { initial: next.title, required: true });
            next.description = await askText('Description', { initial: next.description, required: true });
            const cat = await askSelect<PrincipleCategory>(
              'Category',
              CATEGORIES.map((cc) => ({ name: cc, message: cc })),
              { initial: next.category },
            );
            next.category = cat;
            const pr = await askText('Priority (1-10)', { initial: String(next.priority) });
            next.priority = clampPriority(pr);
            next.behavior = await askText('Behavior', { initial: next.behavior, required: true });
            next.antiPattern = (await askText('Anti-pattern', { initial: next.antiPattern ?? '' })) || undefined;
            next.triggerQuestions = nonEmptyList(
              await askList('Trigger question', next.triggerQuestions ?? []),
            );
            next.examples = nonEmptyList(await askList('Example', next.examples ?? []));
            next.isActive = await askConfirm('Active?', next.isActive);
          }
          next.updatedAt = nowIso();
          await ctx.storage.updatePrinciple(next);
          if (ctx.json) {
            process.stdout.write(JSON.stringify({ principle: next, missing: missingSteps(next) }, null, 2) + '\n');
            return;
          }
          process.stdout.write(`${c.ok('✓')} Updated ${c.bold(next.title)}\n`);
          printGapHint(next);
        } finally {
          await closeContext(ctx);
        }
      },
    );

  // --------------------------------------------------------------
  // delete
  // --------------------------------------------------------------
  p.command('delete <idOrTitle>')
    .description('delete a principle')
    .option('--yes', 'skip confirmation prompt')
    .action(async (idOrTitle: string, opts: { yes?: boolean }) => {
      const ctx = await openContext(p);
      try {
        const principle = await resolvePrinciple(ctx.storage.loadPrinciples(), idOrTitle);
        if (!opts.yes) {
          const ok = await askConfirm(`Delete principle "${principle.title}"?`, false);
          if (!ok) {
            process.stdout.write(c.hint('  aborted.\n'));
            return;
          }
        }
        await ctx.storage.deletePrinciple(principle.id);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ deleted: principle.id }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Deleted ${principle.title}\n`);
      } finally {
        await closeContext(ctx);
      }
    });

  // --------------------------------------------------------------
  // seed-starters
  // --------------------------------------------------------------
  p.command('seed-starters')
    .description('seed 8 Dalio-inspired starters (skips by default if any principle exists)')
    .option('--force', 'add starters even if there are already principles in the workspace')
    .action(async (opts: { force?: boolean }) => {
      const ctx = await openContext(p);
      try {
        const existing = await ctx.storage.loadPrinciples();
        if (existing.length > 0 && !opts.force) {
          process.stdout.write(
            c.warn(
              `  ${existing.length} principle${existing.length === 1 ? '' : 's'} already exist — pass --force to add starters on top.\n`,
            ),
          );
          return;
        }
        const now = nowIso();
        let added = 0;
        for (const starter of STARTER_PRINCIPLES) {
          const principle: Principle = {
            id: generateUUID(),
            category: starter.category,
            title: starter.title,
            description: starter.description,
            behavior: starter.behavior,
            antiPattern: starter.antiPattern,
            triggerQuestions: starter.triggerQuestions,
            priority: starter.priority,
            examples: starter.examples,
            isActive: starter.isActive,
            createdAt: now,
            updatedAt: now,
          };
          await ctx.storage.savePrinciple(principle);
          added++;
        }
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ added }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Seeded ${added} starter principle${added === 1 ? '' : 's'}.\n`);
      } finally {
        await closeContext(ctx);
      }
    });

  // --------------------------------------------------------------
  // explore — Socratic wizard + review (interactive)
  // --------------------------------------------------------------
  p.command('explore')
    .description('Socratic wizard: behavior → anti-pattern → triggers → examples → priority, then review before saving')
    .option('--principle <idOrTitle>', 'principle to refine (default: pick interactively)')
    .option('--title <title>', 'start a new draft principle with this title')
    .option('--description <text>', 'description for a new draft')
    .option('--category <cat>', 'category for a new draft')
    .option('--steps <list>', 'only these steps, comma-separated (e.g. antipattern,triggers,examples)')
    .option('--only-missing', 'only the steps whose field is still empty')
    .option('--auto-accept', 'accept synthesised answers without asking')
    .option('--no-review', 'save straight after the last step, without the review screen')
    .option('--save-as-new', 'save the explored draft as a new principle (default: overwrite if --principle given)')
    .action(
      async (opts: {
        principle?: string;
        title?: string;
        description?: string;
        category?: string;
        steps?: string;
        onlyMissing?: boolean;
        autoAccept?: boolean;
        review?: boolean;
        saveAsNew?: boolean;
      }) => {
        if (!process.stdin.isTTY) {
          throw new UserError(
            '`aab principles explore` is interactive and needs a terminal.',
            'Use `aab principles session start …` to run the explorer one command at a time.',
          );
        }
        const ctx = await openContext(p);
        try {
          const all = await ctx.storage.loadPrinciples();
          const { draft, existing } = await resolveExploreTarget(all, opts);
          const steps = chooseSteps(draft, opts.steps, opts.onlyMissing);
          if (steps.length === 0) {
            process.stdout.write(c.ok('  Nothing to explore — every field of this principle is already filled.\n'));
            return;
          }
          const settings = await ctx.storage.loadSettings();
          let session = createExplorerSession({ draft, principleId: existing?.id, steps });
          session = await runInteractiveExplorer(session, settings, { autoAccept: !!opts.autoAccept });
          if (opts.review !== false) {
            const reviewed = await runInteractiveReview(session);
            if (!reviewed) {
              process.stdout.write(c.hint('  discarded — nothing saved.\n'));
              return;
            }
            session = reviewed;
          }
          const saved = await persistDraft(ctx, session, existing, !!opts.saveAsNew);
          if (ctx.json) {
            process.stdout.write(JSON.stringify(saved, null, 2) + '\n');
            return;
          }
          process.stdout.write(
            `\n${c.ok('✓')} ${saved.mode === 'created' ? 'Created' : 'Updated'} ${c.bold(saved.principle.title)}\n`,
          );
          printGapHint(saved.principle);
        } finally {
          await closeContext(ctx);
        }
      },
    );

  // --------------------------------------------------------------
  // enrich — find principles with empty fields and fill them
  // --------------------------------------------------------------
  p.command('enrich')
    .description('list principles with empty anti-pattern / triggers / examples, and fill them with the explorer')
    .option('--all', 'include inactive principles')
    .option('--principle <idOrTitle>', 'go straight to this principle')
    .option('--list', 'only list the gaps, do not start the explorer')
    .action(async (opts: { all?: boolean; principle?: string; list?: boolean }) => {
      const listOnly = !!opts.list || !process.stdin.isTTY;
      const ctx = await openContext(p, { lock: !listOnly && !wantsJson(p) });
      try {
        const all = await ctx.storage.loadPrinciples();
        const pool = opts.principle
          ? [await resolvePrinciple(Promise.resolve(all), opts.principle)]
          : all.filter((pp) => opts.all || pp.isActive);
        const gaps = pool
          .map((pp) => ({ principle: pp, missing: missingSteps(pp) }))
          .filter((g) => g.missing.length > 0)
          .sort((a, b) => b.principle.priority - a.principle.priority);

        if (ctx.json || listOnly) {
          if (ctx.json) {
            process.stdout.write(
              JSON.stringify(
                {
                  checked: pool.length,
                  complete: pool.length - gaps.length,
                  incomplete: gaps.map((g) => ({
                    id: g.principle.id,
                    shortId: g.principle.id.slice(0, 8),
                    title: g.principle.title,
                    priority: g.principle.priority,
                    isActive: g.principle.isActive,
                    missing: g.missing,
                  })),
                  next: gaps[0]
                    ? `aab principles session start --principle ${gaps[0].principle.id.slice(0, 8)} --only-missing`
                    : null,
                },
                null,
                2,
              ) + '\n',
            );
            return;
          }
          renderGapTable(pool.length, gaps);
          if (gaps[0]) {
            process.stdout.write(
              c.hint(
                `\n  Fill one: aab principles explore --principle ${gaps[0].principle.id.slice(0, 8)} --only-missing\n` +
                  `  Without a terminal: aab principles session start --principle ${gaps[0].principle.id.slice(0, 8)} --only-missing\n`,
              ),
            );
          }
          return;
        }

        renderGapTable(pool.length, gaps);
        if (gaps.length === 0) return;
        const settings = await ctx.storage.loadSettings();
        let queue = gaps;
        while (queue.length > 0) {
          const choice = await askSelect<string>('Fill which principle?', [
            ...queue.map((g) => ({
              name: g.principle.id,
              message: g.principle.title,
              hint: `missing ${g.missing.map((s) => STEP_LABEL[s].toLowerCase()).join(', ')}`,
            })),
            { name: '__done__', message: '(done for now)' },
          ]);
          if (choice === '__done__') break;
          const gap = queue.find((g) => g.principle.id === choice);
          if (!gap) break;
          let session = createExplorerSession({
            draft: { ...gap.principle },
            principleId: gap.principle.id,
            steps: gap.missing,
          });
          session = await runInteractiveExplorer(session, settings, { autoAccept: false });
          const reviewed = await runInteractiveReview(session);
          if (reviewed) {
            const saved = await persistDraft(ctx, reviewed, gap.principle, false);
            process.stdout.write(`${c.ok('✓')} Updated ${c.bold(saved.principle.title)}\n`);
          }
          queue = queue.filter((g) => g.principle.id !== choice);
        }
      } finally {
        await closeContext(ctx);
      }
    });

  registerSessionCommands(p);
}

/** `enrich --json` only reads; avoid taking the workspace lock for it. */
function wantsJson(cmd: Command): boolean {
  return !!cmd.optsWithGlobals<{ json?: boolean }>().json;
}

// ----------------------------------------------------------------
// session — the explorer as one command per turn
// ----------------------------------------------------------------

function registerSessionCommands(p: Command): void {
  const s = p
    .command('session')
    .description('run the Principle Explorer one command at a time (for agents and scripts; no terminal dialog)');

  s.command('start')
    .description('start an explorer session; the coach opens the first step')
    .option('--principle <idOrTitle>', 'refine an existing principle')
    .option('--title <title>', 'or start a new draft with this title')
    .option('--description <text>', 'description for a new draft')
    .option('--category <cat>', 'category for a new draft (default work)')
    .option('--steps <list>', 'only these steps, comma-separated')
    .option('--only-missing', 'only the steps whose field is still empty')
    .action(
      async (opts: {
        principle?: string;
        title?: string;
        description?: string;
        category?: string;
        steps?: string;
        onlyMissing?: boolean;
      }) => {
        const ctx = await openContext(s);
        try {
          let draft: ExplorerDraft;
          let principleId: string | undefined;
          if (opts.principle) {
            const target = await resolvePrinciple(ctx.storage.loadPrinciples(), opts.principle);
            draft = { ...target };
            principleId = target.id;
          } else if (opts.title) {
            draft = {
              title: opts.title,
              description: opts.description ?? '',
              category: normalizeCategory(opts.category ?? 'work'),
              priority: 5,
              behavior: '',
              isActive: true,
            };
          } else {
            throw new UserError('Pass --principle <id|title> or --title <title>.');
          }
          const steps = chooseSteps(draft, opts.steps, opts.onlyMissing);
          if (steps.length === 0) {
            throw new UserError('Nothing to explore — every field of this principle is already filled.');
          }
          const settings = await ctx.storage.loadSettings();
          let session = createExplorerSession({ draft, principleId, steps });
          const turn = await coachTurn(session, '', settings, !ctx.json);
          session = turn.session;
          saveExplorerSession(ctx.workspace.root, session);
          emitTurn(ctx, session, turn.reply);
        } finally {
          await closeContext(ctx);
        }
      },
    );

  s.command('reply <sessionId> <message...>')
    .description('answer the coach on the current step')
    .action(async (sessionId: string, message: string[]) => {
      const ctx = await openContext(s);
      try {
        let session = loadExplorerSession(ctx.workspace.root, sessionId);
        const settings = await ctx.storage.loadSettings();
        const turn = await coachTurn(session, message.join(' '), settings, !ctx.json);
        session = turn.session;
        saveExplorerSession(ctx.workspace.root, session);
        emitTurn(ctx, session, turn.reply);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('accept <sessionId>')
    .description("accept the coach's suggestion for the current step (or your own value) and open the next step")
    .option('--value <text>', 'use this value instead of the suggestion (numbered lines for triggers/examples)')
    .option('--item <text>', 'for triggers/examples: one item of your own list (repeatable)', collect)
    .option('--no-open', 'do not let the coach open the next step yet')
    .action(async (sessionId: string, opts: { value?: string; item?: string[]; open?: boolean }) => {
      const ctx = await openContext(s);
      try {
        let session = loadExplorerSession(ctx.workspace.root, sessionId);
        const override = opts.item && opts.item.length > 0 ? opts.item.join('\n') : opts.value;
        session = acceptStep(session, override);
        let reply: string | undefined;
        if (session.status === 'exploring' && opts.open !== false) {
          const settings = await ctx.storage.loadSettings();
          const turn = await coachTurn(session, '', settings, !ctx.json);
          session = turn.session;
          reply = turn.reply;
        }
        saveExplorerSession(ctx.workspace.root, session);
        emitTurn(ctx, session, reply);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('skip <sessionId>')
    .description('leave the current step empty and open the next one')
    .option('--no-open', 'do not let the coach open the next step yet')
    .action(async (sessionId: string, opts: { open?: boolean }) => {
      const ctx = await openContext(s);
      try {
        let session = skipStep(loadExplorerSession(ctx.workspace.root, sessionId));
        let reply: string | undefined;
        if (session.status === 'exploring' && opts.open !== false) {
          const settings = await ctx.storage.loadSettings();
          const turn = await coachTurn(session, '', settings, !ctx.json);
          session = turn.session;
          reply = turn.reply;
        }
        saveExplorerSession(ctx.workspace.root, session);
        emitTurn(ctx, session, reply);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('edit <sessionId>')
    .description('change a field of the draft before saving (the review step)')
    .requiredOption('--field <field>', 'title | description | category | behavior | anti-pattern | triggers | examples | priority')
    .requiredOption('--value <text>', 'new value; repeat for triggers/examples (one item per flag)', collect)
    .action(async (sessionId: string, opts: { field: string; value: string[] }) => {
      const ctx = await openContext(s);
      try {
        let session = loadExplorerSession(ctx.workspace.root, sessionId);
        session = applyFieldEdit(session, opts.field, opts.value);
        saveExplorerSession(ctx.workspace.root, session);
        emitTurn(ctx, session, undefined);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('show <sessionId>')
    .description('show the draft, the step and the transcript of the current step')
    .action(async (sessionId: string) => {
      const ctx = await openContext(s, { lock: false });
      try {
        const session = loadExplorerSession(ctx.workspace.root, sessionId);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ session }, null, 2) + '\n');
          return;
        }
        const step = currentStep(session);
        for (const t of session.history.filter((tt) => tt.step === step)) {
          process.stdout.write(`${t.role === 'user' ? c.cyan('you:') : c.gray('coach:')} ${t.content}\n\n`);
        }
        emitTurn(ctx, session, undefined);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('save <sessionId>')
    .description('write the draft to principles.json and close the session')
    .option('--as-new', 'save as a new principle even when refining an existing one')
    .option('--keep', 'keep the session file after saving')
    .action(async (sessionId: string, opts: { asNew?: boolean; keep?: boolean }) => {
      const ctx = await openContext(s);
      try {
        const session = loadExplorerSession(ctx.workspace.root, sessionId);
        const all = await ctx.storage.loadPrinciples();
        const existing = session.principleId ? all.find((pp) => pp.id === session.principleId) : undefined;
        if (session.principleId && !existing && !opts.asNew) {
          throw new UserError(
            'The principle this session refines no longer exists.',
            'Pass --as-new to save the draft as a new principle.',
          );
        }
        const saved = await persistDraft(ctx, session, existing, !!opts.asNew);
        if (opts.keep) {
          saveExplorerSession(ctx.workspace.root, { ...session, status: 'saved', savedPrincipleId: saved.principle.id });
        } else {
          deleteExplorerSession(ctx.workspace.root, session.id);
        }
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ ...saved, missing: missingSteps(saved.principle) }, null, 2) + '\n');
          return;
        }
        process.stdout.write(
          `${c.ok('✓')} ${saved.mode === 'created' ? 'Created' : 'Updated'} ${c.bold(saved.principle.title)} (id ${saved.principle.id.slice(0, 8)})\n`,
        );
        printGapHint(saved.principle);
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('list')
    .description('list open explorer sessions')
    .action(async () => {
      const ctx = await openContext(s, { lock: false });
      try {
        const sessions = listExplorerSessions(ctx.workspace.root);
        if (ctx.json) {
          process.stdout.write(
            JSON.stringify({ sessions: sessions.map((ss) => summarizeSession(ss)) }, null, 2) + '\n',
          );
          return;
        }
        if (sessions.length === 0) {
          process.stdout.write(c.hint('  (no open explorer sessions)\n'));
          return;
        }
        for (const ss of sessions) {
          const step = currentStep(ss);
          process.stdout.write(
            `  ${c.cyan(ss.id.slice(0, 8))} ${c.bold(ss.draft.title)} ${c.hint(
              `· ${ss.status}${step ? ` · step ${STEP_LABEL[step]}` : ''} · ${ss.updatedAt.slice(0, 16).replace('T', ' ')}`,
            )}\n`,
          );
        }
      } finally {
        await closeContext(ctx);
      }
    });

  s.command('discard <sessionId>')
    .description('delete an explorer session without saving')
    .action(async (sessionId: string) => {
      const ctx = await openContext(s);
      try {
        const session = loadExplorerSession(ctx.workspace.root, sessionId);
        deleteExplorerSession(ctx.workspace.root, session.id);
        if (ctx.json) {
          process.stdout.write(JSON.stringify({ discarded: session.id }, null, 2) + '\n');
          return;
        }
        process.stdout.write(`${c.ok('✓')} Discarded session ${session.id.slice(0, 8)}\n`);
      } finally {
        await closeContext(ctx);
      }
    });
}

async function coachTurn(
  session: ExplorerSession,
  message: string,
  settings: AppSettings,
  showSpinner: boolean,
): Promise<{ session: ExplorerSession; reply: string }> {
  const sp = showSpinner ? spinner('Coach thinking...') : undefined;
  sp?.start();
  try {
    const { session: next, result } = await runExplorerTurn(session, message, settings);
    sp?.stop();
    return { session: next, reply: result.reply };
  } catch (error) {
    sp?.fail(`Coach failed: ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

function summarizeSession(session: ExplorerSession) {
  const step = currentStep(session);
  return {
    id: session.id,
    shortId: session.id.slice(0, 8),
    status: session.status,
    principleId: session.principleId ?? null,
    step: step ?? null,
    stepNumber: step ? session.stepIndex + 1 : null,
    steps: session.steps,
    pendingSuggested: session.pendingSuggested ?? null,
    outcomes: session.outcomes,
    draft: session.draft,
    updatedAt: session.updatedAt,
  };
}

function nextCommands(session: ExplorerSession): string[] {
  const id = session.id.slice(0, 8);
  if (session.status === 'review') {
    return [
      `aab principles session save ${id}`,
      `aab principles session edit ${id} --field <field> --value "<text>"`,
    ];
  }
  if (session.status === 'saved') return [];
  const out = [`aab principles session reply ${id} "<answer>"`];
  if (session.pendingSuggested) out.unshift(`aab principles session accept ${id}`);
  out.push(`aab principles session accept ${id} --value "<your own>"`, `aab principles session skip ${id}`);
  return out;
}

function emitTurn(ctx: CommandContext, session: ExplorerSession, reply: string | undefined): void {
  const step = currentStep(session);
  if (ctx.json) {
    process.stdout.write(
      JSON.stringify({ session: summarizeSession(session), reply: reply ?? null, next: nextCommands(session) }, null, 2) +
        '\n',
    );
    return;
  }
  const where = step
    ? `step ${session.stepIndex + 1}/${session.steps.length}: ${STEP_LABEL[step]}`
    : session.status === 'review'
      ? 'all steps done — review'
      : session.status;
  process.stdout.write(`${c.bold(c.cyan(`[${session.id.slice(0, 8)}] ${where}`))}\n`);
  if (reply) process.stdout.write(`\n${c.gray('coach:')}\n${reply}\n`);
  if (session.pendingSuggested) {
    process.stdout.write(`\n${c.ok('Suggested:')} ${session.pendingSuggested}\n`);
  }
  if (session.status === 'review') {
    process.stdout.write('\n');
    renderDraft(session.draft);
  }
  const next = nextCommands(session);
  if (next.length > 0) {
    process.stdout.write(`\n${c.hint('next:')}\n${next.map((n) => c.hint(`  ${n}`)).join('\n')}\n`);
  }
}

function applyFieldEdit(session: ExplorerSession, fieldRaw: string, values: string[]): ExplorerSession {
  const field = fieldRaw.toLowerCase().replace(/[-_\s]/g, '');
  const single = values.join(' ').trim();
  switch (field) {
    case 'title':
      if (!single) throw new UserError('Title cannot be empty.');
      return editDraftField(session, 'title', single);
    case 'description':
      return editDraftField(session, 'description', single);
    case 'category':
      return editDraftField(session, 'category', normalizeCategory(single));
    case 'behavior':
    case 'behaviour':
      return editDraftField(session, 'behavior', single);
    case 'antipattern':
      return editDraftField(session, 'antiPattern', single);
    case 'triggers':
    case 'triggerquestions':
      return editDraftField(session, 'triggerQuestions', values.map((v) => v.trim()).filter(Boolean));
    case 'examples':
      return editDraftField(session, 'examples', values.map((v) => v.trim()).filter(Boolean));
    case 'priority':
      return editDraftField(session, 'priority', clampPriority(single));
    default:
      throw new UserError(
        `Unknown field "${fieldRaw}"`,
        'Use one of: title, description, category, behavior, anti-pattern, triggers, examples, priority',
      );
  }
}

// ----------------------------------------------------------------
// Interactive explorer + review (shared by `explore` and `enrich`)
// ----------------------------------------------------------------

/** Turns the user may spend talking on one step before we offer the exit. */
const TURNS_BEFORE_EXIT_OFFER = 4;

async function runInteractiveExplorer(
  start: ExplorerSession,
  settings: AppSettings,
  opts: { autoAccept: boolean },
): Promise<ExplorerSession> {
  let session = start;
  while (session.status === 'exploring') {
    const step = currentStep(session);
    if (!step) break;
    process.stdout.write(
      `\n${c.bold(c.cyan(`Step ${session.stepIndex + 1}/${session.steps.length}: ${STEP_LABEL[step]}`))}\n`,
    );
    let turn = await coachTurn(session, '', settings, true);
    session = turn.session;
    process.stdout.write(`${c.gray('coach:')}\n${turn.reply}\n\n`);
    let userTurns = 0;

    while (session.status === 'exploring' && currentStep(session) === step) {
      if (session.pendingSuggested) {
        process.stdout.write(`${c.ok('Suggested:')} ${session.pendingSuggested}\n\n`);
        const action = opts.autoAccept
          ? 'accept'
          : await askSelect<'accept' | 'edit' | 'discuss' | 'skip'>(`What about this ${STEP_LABEL[step].toLowerCase()}?`, [
              { name: 'accept', message: 'Accept' },
              { name: 'edit', message: 'Edit it, then accept' },
              { name: 'discuss', message: 'Keep talking — it is not right yet' },
              { name: 'skip', message: 'Skip this step' },
            ]);
        if (action === 'accept') {
          session = acceptStep(session);
        } else if (action === 'edit') {
          session = acceptStep(session, await editSuggestion(step, session.pendingSuggested));
        } else if (action === 'skip') {
          session = skipStep(session);
        } else {
          const msg = await askText('you', { required: true });
          turn = await coachTurn(session, msg, settings, true);
          session = turn.session;
          process.stdout.write(`${c.gray('coach:')}\n${turn.reply}\n\n`);
          userTurns++;
        }
        continue;
      }

      if (userTurns >= TURNS_BEFORE_EXIT_OFFER) {
        const action = await askSelect<'more' | 'own' | 'skip'>('The coach has not landed a suggestion yet.', [
          { name: 'more', message: 'Keep talking' },
          { name: 'own', message: 'Write the answer myself' },
          { name: 'skip', message: 'Skip this step' },
        ]);
        if (action === 'own') {
          session = acceptStep(session, await editSuggestion(step, ''));
          continue;
        }
        if (action === 'skip') {
          session = skipStep(session);
          continue;
        }
      }
      const msg = await askText('you (empty = write your own answer or skip)');
      if (!msg.trim()) {
        const own = await editSuggestion(step, '');
        session = own.trim() ? acceptStep(session, own) : skipStep(session);
        continue;
      }
      turn = await coachTurn(session, msg, settings, true);
      session = turn.session;
      process.stdout.write(`${c.gray('coach:')}\n${turn.reply}\n\n`);
      userTurns++;
    }
  }
  return session;
}

/** Let the user edit a suggested value. Lists are edited item by item. */
async function editSuggestion(step: ExplorerStep, suggested: string): Promise<string> {
  if (step === 'triggers' || step === 'examples') {
    const items = suggested
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
      .filter(Boolean);
    const edited = await askList(step === 'triggers' ? 'Trigger question' : 'Example', items);
    return edited.join('\n');
  }
  if (step === 'priority') {
    const m = suggested.match(/(\d+)/);
    return askText('Priority (1-10)', { initial: m?.[1] ?? '5', required: true });
  }
  return askText(STEP_LABEL[step], { initial: suggested });
}

type ReviewField = 'title' | 'description' | 'category' | 'behavior' | 'antiPattern' | 'triggerQuestions' | 'examples' | 'priority';

/**
 * The review step: show the whole draft and let the user fix any field
 * before it is written. Returns undefined when the user discards it.
 */
async function runInteractiveReview(start: ExplorerSession): Promise<ExplorerSession | undefined> {
  let session = start;
  for (;;) {
    process.stdout.write(`\n${c.bold('Review before saving')}\n`);
    renderDraft(session.draft);
    const choice = await askSelect<'save' | 'discard' | ReviewField>('Save, or change a field first?', [
      { name: 'save', message: 'Save' },
      { name: 'title', message: 'Edit title' },
      { name: 'description', message: 'Edit description' },
      { name: 'category', message: 'Edit category' },
      { name: 'behavior', message: 'Edit behavior' },
      { name: 'antiPattern', message: 'Edit anti-pattern' },
      { name: 'triggerQuestions', message: 'Edit trigger questions' },
      { name: 'examples', message: 'Edit examples' },
      { name: 'priority', message: 'Edit priority' },
      { name: 'discard', message: 'Discard (save nothing)' },
    ]);
    if (choice === 'save') return session;
    if (choice === 'discard') {
      const sure = await askConfirm('Discard this draft?', false);
      if (sure) return undefined;
      continue;
    }
    const d = session.draft;
    switch (choice) {
      case 'title':
        session = editDraftField(session, 'title', await askText('Title', { initial: d.title, required: true }));
        break;
      case 'description':
        session = editDraftField(session, 'description', await askText('Description', { initial: d.description }));
        break;
      case 'category':
        session = editDraftField(
          session,
          'category',
          await askSelect<PrincipleCategory>(
            'Category',
            CATEGORIES.map((cc) => ({ name: cc, message: cc })),
            { initial: d.category },
          ),
        );
        break;
      case 'behavior':
        session = editDraftField(session, 'behavior', await askText('Behavior', { initial: d.behavior ?? '' }));
        break;
      case 'antiPattern':
        session = editDraftField(session, 'antiPattern', await askText('Anti-pattern', { initial: d.antiPattern ?? '' }));
        break;
      case 'triggerQuestions':
        session = editDraftField(session, 'triggerQuestions', await askList('Trigger question', d.triggerQuestions ?? []));
        break;
      case 'examples':
        session = editDraftField(session, 'examples', await askList('Example', d.examples ?? []));
        break;
      case 'priority':
        session = editDraftField(
          session,
          'priority',
          clampPriority(await askText('Priority (1-10)', { initial: String(d.priority ?? 5) })),
        );
        break;
    }
  }
}

async function persistDraft(
  ctx: CommandContext,
  session: ExplorerSession,
  existing: Principle | undefined,
  asNew: boolean,
): Promise<{ principle: Principle; mode: 'created' | 'updated' }> {
  if (existing && !asNew) {
    const principle = draftToPrinciple(session, existing);
    await ctx.storage.updatePrinciple(principle);
    return { principle, mode: 'updated' };
  }
  const principle = draftToPrinciple(session);
  await ctx.storage.savePrinciple(principle);
  return { principle, mode: 'created' };
}

async function resolveExploreTarget(
  all: Principle[],
  opts: { principle?: string; title?: string; description?: string; category?: string },
): Promise<{ draft: ExplorerDraft; existing?: Principle }> {
  if (opts.principle) {
    const target = await resolvePrinciple(Promise.resolve(all), opts.principle);
    return { draft: { ...target }, existing: target };
  }
  if (opts.title) {
    return {
      draft: {
        title: opts.title,
        description: opts.description ?? '',
        category: normalizeCategory(opts.category ?? 'work'),
        priority: 5,
        behavior: '',
        isActive: true,
      },
    };
  }
  if (all.length > 0) {
    const choice = await askSelect<string>('Refine which principle?', [
      { name: '__new__', message: '(new draft)' },
      ...all.map((pp) => {
        const gaps = missingSteps(pp);
        return {
          name: pp.id,
          message: pp.title,
          hint: gaps.length > 0 ? `missing ${gaps.map((g) => STEP_LABEL[g].toLowerCase()).join(', ')}` : undefined,
        };
      }),
    ]);
    if (choice !== '__new__') {
      const found = all.find((pp) => pp.id === choice);
      if (!found) throw new UserError(`Principle ${choice} not found`);
      return { draft: { ...found }, existing: found };
    }
  }
  return {
    draft: {
      title: await askText('Draft title', { required: true }),
      description: await askText('Draft description', { required: true }),
      category: normalizeCategory(
        await askSelect<PrincipleCategory>(
          'Category',
          CATEGORIES.map((cc) => ({ name: cc, message: cc })),
        ),
      ),
      priority: 5,
      behavior: '',
      isActive: true,
    },
  };
}

function chooseSteps(draft: ExplorerDraft, stepsRaw: string | undefined, onlyMissing: boolean | undefined): ExplorerStep[] {
  let steps: ExplorerStep[] = [...EXPLORER_STEPS];
  if (stepsRaw) {
    try {
      steps = parseStepList(stepsRaw);
    } catch (error) {
      throw new UserError(error instanceof Error ? error.message : String(error));
    }
  }
  if (onlyMissing) {
    const missing = new Set(missingSteps(draft));
    steps = steps.filter((st) => missing.has(st));
  }
  return steps;
}

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------

/**
 * Ask for a list one item at a time. With existing items, offer to keep them
 * first. An empty answer ends the list.
 */
async function askList(label: string, existing: string[] = []): Promise<string[]> {
  if (existing.length > 0) {
    process.stdout.write(c.hint(`  Current ${label.toLowerCase()}s:\n`));
    existing.forEach((item, i) => process.stdout.write(c.hint(`    ${i + 1}. ${item}\n`)));
    const keep = await askSelect<'keep' | 'edit' | 'add' | 'clear'>(`${label}s`, [
      { name: 'keep', message: 'Keep as is' },
      { name: 'edit', message: 'Edit them one by one' },
      { name: 'add', message: 'Keep and add more' },
      { name: 'clear', message: 'Start over' },
    ]);
    if (keep === 'keep') return existing;
    if (keep === 'edit') {
      const out: string[] = [];
      for (const item of existing) {
        const v = await askText(`${label} (empty = remove)`, { initial: item });
        if (v.trim()) out.push(v.trim());
      }
      return [...out, ...(await askMore(label, out.length))];
    }
    if (keep === 'add') return [...existing, ...(await askMore(label, existing.length))];
  }
  return askMore(label, 0);
}

async function askMore(label: string, offset: number): Promise<string[]> {
  const out: string[] = [];
  for (let i = offset + 1; ; i++) {
    const v = await askText(`${label} #${i} (Enter to finish)`);
    if (!v.trim()) return out;
    out.push(v.trim());
  }
}

function nonEmptyList(items: string[] | undefined): string[] | undefined {
  const clean = (items ?? []).map((i) => i.trim()).filter(Boolean);
  return clean.length > 0 ? clean : undefined;
}

function printGapHint(p: Principle): void {
  const gaps = missingSteps(p);
  if (gaps.length === 0) return;
  process.stdout.write(
    c.warn(`  Still empty: ${gaps.map((g) => STEP_LABEL[g].toLowerCase()).join(', ')}. `) +
      c.hint(
        `The coach uses these to call out your anti-patterns and ask your trigger questions.\n` +
          `  Fill them: aab principles explore --principle ${p.id.slice(0, 8)} --only-missing\n`,
      ),
  );
}

function renderGapTable(checked: number, gaps: Array<{ principle: Principle; missing: ExplorerStep[] }>): void {
  if (gaps.length === 0) {
    process.stdout.write(c.ok(`  All ${checked} principle${checked === 1 ? '' : 's'} have every field filled.\n`));
    return;
  }
  process.stdout.write(
    `  ${c.bold(String(gaps.length))} of ${checked} principle${checked === 1 ? '' : 's'} have empty fields:\n`,
  );
  for (const g of gaps) {
    process.stdout.write(
      `  [${c.cyan(String(g.principle.priority).padStart(2))}] ${c.bold(g.principle.title)} ${c.hint(
        `· ${g.principle.id.slice(0, 8)}`,
      )} ${c.warn(`missing ${g.missing.map((s) => STEP_LABEL[s].toLowerCase()).join(', ')}`)}\n`,
    );
  }
}

function renderDraft(d: ExplorerDraft): void {
  process.stdout.write(`  ${c.bold(d.title)} ${c.hint(`· ${d.category} · priority ${d.priority ?? 5}/10`)}\n`);
  if (d.description) process.stdout.write(`  ${c.hint('Description:')} ${d.description}\n`);
  process.stdout.write(`  ${c.hint('Behavior:')} ${d.behavior || c.warn('(empty)')}\n`);
  process.stdout.write(`  ${c.hint('Anti-pattern:')} ${d.antiPattern || c.warn('(empty)')}\n`);
  process.stdout.write(`  ${c.hint('Trigger questions:')}${d.triggerQuestions?.length ? '' : ' ' + c.warn('(none)')}\n`);
  for (const q of d.triggerQuestions ?? []) process.stdout.write(`    - ${q}\n`);
  process.stdout.write(`  ${c.hint('Examples:')}${d.examples?.length ? '' : ' ' + c.warn('(none)')}\n`);
  for (const e of d.examples ?? []) process.stdout.write(`    - ${e}\n`);
}

function renderPrincipleDetail(p: Principle): void {
  process.stdout.write(
    `\n${c.bold(p.title)} ${c.hint(`· ${p.category} · priority ${p.priority}/10 · ${p.isActive ? 'active' : 'inactive'}`)}\n`,
  );
  process.stdout.write(`  ${c.hint('id:')} ${p.id}\n`);
  process.stdout.write(`\n${c.bold('Description')}\n${p.description}\n`);
  process.stdout.write(`\n${c.bold('Behavior')}\n${p.behavior}\n`);
  if (p.antiPattern) process.stdout.write(`\n${c.bold('Anti-pattern')}\n${p.antiPattern}\n`);
  if (p.triggerQuestions && p.triggerQuestions.length > 0) {
    process.stdout.write(`\n${c.bold('Trigger questions')}\n`);
    for (const q of p.triggerQuestions) process.stdout.write(`  - ${q}\n`);
  }
  if (p.examples && p.examples.length > 0) {
    process.stdout.write(`\n${c.bold('Examples')}\n`);
    for (const e of p.examples) process.stdout.write(`  - ${e}\n`);
  }
  process.stdout.write('\n');
  printGapHint(p);
}

async function resolvePrinciple(
  loader: Promise<Principle[]>,
  idOrTitle: string,
): Promise<Principle> {
  const principles = await loader;
  const lower = idOrTitle.toLowerCase();
  const byId = principles.find((pp) => pp.id === idOrTitle);
  if (byId) return byId;
  const byShortId = principles.find((pp) => pp.id.startsWith(idOrTitle) && idOrTitle.length >= 4);
  if (byShortId) return byShortId;
  const byTitle = principles.find((pp) => pp.title.toLowerCase() === lower);
  if (byTitle) return byTitle;
  const byPartial = principles.filter((pp) => pp.title.toLowerCase().includes(lower));
  if (byPartial.length === 1 && byPartial[0]) return byPartial[0];
  if (byPartial.length > 1) {
    throw new UserError(
      `Ambiguous principle: "${idOrTitle}" matches ${byPartial.map((pp) => pp.title).join(', ')}`,
      'Use the full title or principle id.',
    );
  }
  throw new UserError(`No principle matches "${idOrTitle}"`, 'Run `aab principles list`.');
}

function normalizeCategory(raw: string): PrincipleCategory {
  const v = raw.toLowerCase().trim();
  if ((CATEGORIES as string[]).includes(v)) return v as PrincipleCategory;
  throw new UserError(`Unknown category "${raw}"`, `Pick one of: ${CATEGORIES.join(', ')}`);
}

function clampPriority(raw: string): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new UserError(`Priority must be a number, got "${raw}"`);
  }
  return Math.max(1, Math.min(10, Math.round(n)));
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}

// Re-export so tsc's verbatim-module-syntax check is satisfied for the type import.
export type { ExplorerStep };
