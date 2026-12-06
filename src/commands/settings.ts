/**
 * `aab settings get|set <key> [value]`
 *
 * Reads and writes individual fields of AppSettings. Settings persist via
 * FsStorageService.saveSettings (with snapshotting). No API-key fields —
 * the CLI shells out to the local `claude` CLI for all LLM calls.
 */
import { Command } from 'commander';
import { closeContext, openContext } from './_context.js';
import { c } from '../ui/colors.js';
import { UserError } from '../core/errors.js';
import {
  type AppSettings,
  DEFAULT_DECISION_INTELLIGENCE_SETTINGS,
  DEFAULT_KNOWLEDGE_WIKI_SETTINGS,
} from '../storage/types.js';

const ALLOWED_KEYS = [
  'boardTitle',
  'maxMembersPerDiscussion',
  'maxTurnsPerDiscussion',
  'orchestratorPromptStyle',
  'autoSummarization',
  'consensusThreshold',
  'enableUserInteraction',
  'userInteractionTimeout',
  'clarificationThreshold',
  'primaryModel',
  'researchModel',
  'fastModel',
  'perCallBudgetUsd',
  'locale',
  'activeBoardId',
] as const satisfies readonly (keyof AppSettings)[];

type AllowedKey = (typeof ALLOWED_KEYS)[number];

/**
 * Nested settings namespaces addressable via dotted keys
 * (`aab settings set decisionIntelligence.verdict false`). The default object
 * is the source of truth for both the valid sub-key set and the value type used
 * for coercion. Phase 9 adds `decisionIntelligence`; `knowledgeWiki` is wired
 * here too (it was previously unsettable from the CLI).
 */
const NESTED_NAMESPACES = {
  decisionIntelligence: DEFAULT_DECISION_INTELLIGENCE_SETTINGS,
  knowledgeWiki: DEFAULT_KNOWLEDGE_WIKI_SETTINGS,
} as const;

type NamespaceKey = keyof typeof NESTED_NAMESPACES;

function isNamespaceKey(ns: string): ns is NamespaceKey {
  return Object.prototype.hasOwnProperty.call(NESTED_NAMESPACES, ns);
}

/** Coerce a CLI string for a nested key, inferring the type from its default. */
function coerceNestedValue(ns: NamespaceKey, subKey: string, raw: string): unknown {
  const defaults = NESTED_NAMESPACES[ns] as unknown as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(defaults, subKey)) {
    const keys = Object.keys(defaults).join(', ');
    throw new UserError(`Unknown setting: ${ns}.${subKey}`, `Allowed ${ns}.* keys: ${keys}`);
  }
  const current = defaults[subKey];
  switch (typeof current) {
    case 'boolean': {
      if (['true', '1', 'yes', 'on'].includes(raw)) return true;
      if (['false', '0', 'no', 'off'].includes(raw)) return false;
      throw new UserError(`Expected boolean (true/false) for ${ns}.${subKey}, got "${raw}"`);
    }
    case 'number': {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new UserError(`Expected a number for ${ns}.${subKey}, got "${raw}"`);
      return n;
    }
    default:
      // string (incl. string-union enums + model aliases) — pass through.
      return raw;
  }
}

/** Read a nested key from settings, falling back to the namespace default. */
function readNestedValue(settings: AppSettings, ns: NamespaceKey, subKey: string): unknown {
  const defaults = NESTED_NAMESPACES[ns] as unknown as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(defaults, subKey)) {
    const keys = Object.keys(defaults).join(', ');
    throw new UserError(`Unknown setting: ${ns}.${subKey}`, `Allowed ${ns}.* keys: ${keys}`);
  }
  const ns_obj = (settings as unknown as Record<string, unknown>)[ns] as Record<string, unknown> | undefined;
  return ns_obj && subKey in ns_obj ? ns_obj[subKey] : defaults[subKey];
}

export function registerSettingsCommand(program: Command): void {
  const settings = program.command('settings').description('view or edit app settings');

  settings
    .command('get [key]')
    .description('print one setting (or all of them when key is omitted)')
    .action(async (key: string | undefined) => {
      const ctx = await openContext(settings, { lock: false });
      try {
        const all = await ctx.storage.loadSettings();
        if (!key) {
          if (ctx.json) {
            process.stdout.write(JSON.stringify(all, null, 2) + '\n');
          } else {
            process.stdout.write(prettySettings(all) + '\n');
          }
          return;
        }
        if (key.includes('.')) {
          const [ns, subKey] = key.split('.', 2) as [string, string];
          if (!isNamespaceKey(ns)) {
            throw new UserError(`Unknown setting namespace: ${ns}`, `Allowed namespaces: ${Object.keys(NESTED_NAMESPACES).join(', ')}`);
          }
          const value = readNestedValue(all, ns, subKey);
          if (ctx.json) process.stdout.write(JSON.stringify({ [key]: value }, null, 2) + '\n');
          else process.stdout.write(`${c.bold(key)}: ${value ?? c.hint('(unset)')}\n`);
          return;
        }
        if (!ALLOWED_KEYS.includes(key as AllowedKey)) {
          throw new UserError(`Unknown setting: ${key}`, `Allowed: ${ALLOWED_KEYS.join(', ')}`);
        }
        const value = (all as unknown as Record<string, unknown>)[key];
        if (ctx.json) process.stdout.write(JSON.stringify({ [key]: value }, null, 2) + '\n');
        else process.stdout.write(`${c.bold(key)}: ${value ?? c.hint('(unset)')}\n`);
      } finally {
        await closeContext(ctx);
      }
    });

  settings
    .command('set <key> <value>')
    .description('update one setting')
    .action(async (key: string, value: string) => {
      const isNested = key.includes('.');
      if (!isNested && !ALLOWED_KEYS.includes(key as AllowedKey)) {
        throw new UserError(
          `Unknown setting: ${key}`,
          `Allowed: ${ALLOWED_KEYS.join(', ')} (or nested ${Object.keys(NESTED_NAMESPACES).join('.* / ')}.*)`,
        );
      }
      const ctx = await openContext(settings);
      try {
        const current = await ctx.storage.loadSettings();
        let next: AppSettings;
        if (isNested) {
          const [ns, subKey] = key.split('.', 2) as [string, string];
          if (!isNamespaceKey(ns)) {
            throw new UserError(`Unknown setting namespace: ${ns}`, `Allowed namespaces: ${Object.keys(NESTED_NAMESPACES).join(', ')}`);
          }
          const coerced = coerceNestedValue(ns, subKey, value);
          const merged = {
            ...NESTED_NAMESPACES[ns],
            ...((current as unknown as Record<string, unknown>)[ns] as object | undefined),
            [subKey]: coerced,
          };
          next = { ...current, [ns]: merged } as AppSettings;
        } else {
          next = { ...current, [key]: coerceSettingValue(key as AllowedKey, value) } as AppSettings;
        }
        await ctx.storage.saveSettings(next);
        process.stdout.write(`${c.ok('✓')} ${key} updated.\n`);
      } finally {
        await closeContext(ctx);
      }
    });
}

function prettySettings(s: AppSettings): string {
  const rows: Array<[string, string]> = [
    ['boardTitle', s.boardTitle],
    ['primaryModel', String(s.primaryModel)],
    ['fastModel', String(s.fastModel)],
    ['researchModel', String(s.researchModel)],
    ['maxMembersPerDiscussion', String(s.maxMembersPerDiscussion)],
    ['maxTurnsPerDiscussion', String(s.maxTurnsPerDiscussion)],
    ['consensusThreshold', String(s.consensusThreshold)],
    ['enableUserInteraction', String(s.enableUserInteraction)],
    ['clarificationThreshold', String(s.clarificationThreshold)],
    ['orchestratorPromptStyle', s.orchestratorPromptStyle],
    ['autoSummarization', String(s.autoSummarization)],
    ['perCallBudgetUsd', s.perCallBudgetUsd != null ? String(s.perCallBudgetUsd) : '(unset)'],
    ['locale', s.locale ?? '(unset)'],
    ['activeBoardId', s.activeBoardId ?? '(unset — all active members; set via `aab board use`)'],
  ];
  const width = Math.max(...rows.map(([k]) => k.length));
  return rows.map(([k, v]) => `  ${c.bold(k.padEnd(width))}  ${v}`).join('\n');
}

function coerceSettingValue(key: AllowedKey, raw: string): unknown {
  switch (key) {
    case 'maxMembersPerDiscussion':
    case 'maxTurnsPerDiscussion':
    case 'consensusThreshold':
    case 'userInteractionTimeout':
    case 'clarificationThreshold':
    case 'perCallBudgetUsd': {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new UserError(`Expected a number for ${key}, got "${raw}"`);
      return n;
    }
    case 'autoSummarization':
    case 'enableUserInteraction': {
      if (raw === 'true' || raw === '1' || raw === 'yes') return true;
      if (raw === 'false' || raw === '0' || raw === 'no') return false;
      throw new UserError(`Expected boolean (true/false) for ${key}, got "${raw}"`);
    }
    case 'orchestratorPromptStyle': {
      if (!['analytical', 'creative', 'balanced'].includes(raw))
        throw new UserError(`Expected analytical|creative|balanced for ${key}, got "${raw}"`);
      return raw;
    }
    case 'primaryModel':
    case 'fastModel':
    case 'researchModel': {
      // Allow aliases (sonnet/opus/haiku/inherit) or full ids — pass through.
      return raw;
    }
    default:
      return raw;
  }
}
