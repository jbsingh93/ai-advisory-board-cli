/**
 * Honest confidence & consensus aggregation (Phase 9 Gap 2 —
 * DECISION_INTELLIGENCE.md §2.3). Replaces the word-counting heuristics in
 * orchestrator.ts.
 *
 * Three composable pieces:
 *   1. clusterStances        — ONE fast-model call: semantic grouping of member
 *                              recommendations (semantic entropy across members,
 *                              not the word "agree"). Deterministic fallback when
 *                              the call fails.
 *   2. surprisinglyPopular   — deterministic: elevate the informed minority via
 *                              Prelec's Surprisingly-Popular algorithm using each
 *                              member's metaPrediction. Falls back to
 *                              confidence-weighted plurality when meta-predictions
 *                              are missing.
 *   3. aggregateConfidence   — deterministic: down-shrink raw probabilities to
 *                              counter RLHF overconfidence, pool with mild
 *                              extremizing, compute dispersion + the
 *                              "confident but split" lowConfidenceFlag, map to a
 *                              WEP verbal band.
 *
 * Research basis: Prelec (Nature 2017), self-consistency (2203.11171), semantic
 * entropy (2302.09664), RLHF overconfidence (2306.13063), ICD-203/WEP bands.
 */
import { runClaude, extractText } from '../../llm/claude-code-runner.js';
import { logger } from '../logger.js';
import { generateUUID, nowIso } from '../utils.js';
import { safeParseJSONWithSchema } from '../parsing/safe-json.js';
import { stanceClusteringPayloadSchema } from '../parsing/llm-response-schemas.js';
import { pickThinking } from './thinking.js';
import type {
  AggregationResult,
  AppSettings,
  Response,
  StanceCluster,
  StorageService,
  TokenUsageLog,
} from '../../storage/types.js';

/** The slice of a member's judgment the aggregation needs. */
export interface MemberJudgment {
  name: string;
  recommendation?: string;
  probability?: number;
  metaPrediction?: string;
  abstain?: boolean;
}

export interface AggregateOptions {
  responses: Response[];
  settings: AppSettings;
  signal?: AbortSignal;
  storage?: StorageService;
  discussionId?: string;
}

// Tunable constants (kept here so tests can reason about them).
const SHRINK_FACTOR = 0.8; // pull each raw probability 20% toward 50 (RLHF de-bias)
const HIGH_MEAN_THRESHOLD = 70; // panel probability considered "confident"
const HIGH_DISPERSION_THRESHOLD = 20; // stdev of member probabilities considered "split"

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Aggregate a round's member responses into an honest, dispersion-based result.
 * Never throws — a clustering hiccup degrades to a deterministic grouping.
 */
export async function aggregateRound(opts: AggregateOptions): Promise<AggregationResult> {
  const judgments = toJudgments(opts.responses);
  const { clusters, dissenters } = await clusterStances(judgments, opts);

  const sp = surprisinglyPopular(judgments, clusters, opts.settings);
  const winning = clusters.find((c) => c.label === sp.winningStance) ?? clusters[0];
  const conf = aggregateConfidence(judgments, winning?.memberNames ?? []);

  return {
    panelProbability: conf.panelProbability,
    verbalBand: conf.verbalBand,
    winningStance: winning?.label ?? sp.winningStance,
    dispersion: conf.dispersion,
    lowConfidenceFlag: conf.lowConfidenceFlag,
    clusters,
    dissenters,
    surprisinglyPopularStance: sp.surprisinglyPopularStance,
    method: sp.method,
    sampleSize: conf.sampleSize,
    generatedAt: nowIso(),
  };
}

/** Project Response[] → MemberJudgment[] (the only fields aggregation reads). */
export function toJudgments(responses: Response[]): MemberJudgment[] {
  return responses.map((r) => ({
    name: r.memberName,
    recommendation: r.structuredData?.recommendation,
    probability: typeof r.structuredData?.probability === 'number' ? r.structuredData.probability : undefined,
    metaPrediction: r.structuredData?.metaPrediction,
    abstain: r.structuredData?.abstain,
  }));
}

// ---------------------------------------------------------------------------
// 1. Stance clustering (semantic — one fast-model call, thinking OFF)
// ---------------------------------------------------------------------------

export async function clusterStances(
  judgments: MemberJudgment[],
  opts: AggregateOptions,
): Promise<{ clusters: StanceCluster[]; dissenters: string[] }> {
  // Members who abstain or didn't give a recommendation can't be clustered.
  const usable = judgments.filter((j) => !j.abstain && (j.recommendation ?? '').trim().length > 0);
  if (usable.length === 0) return { clusters: [], dissenters: [] };
  if (usable.length === 1) {
    return {
      clusters: [{ label: usable[0]!.recommendation!.trim(), memberNames: [usable[0]!.name], representativeStance: usable[0]!.recommendation!.trim() }],
      dissenters: [],
    };
  }

  const prompt = buildClusterPrompt(usable);
  try {
    const dial = pickThinking({ role: 'aggregate', settings: opts.settings });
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
      logAggregateUsage(opts.storage, {
        discussionId: opts.discussionId,
        model: typeof dial.model === 'string' ? dial.model : 'haiku',
        usage: result.json?.usage,
        costUsd: result.json?.cost_usd ?? 0,
      });
    }
    const parsed = safeParseJSONWithSchema(extractText(result), stanceClusteringPayloadSchema);
    if (parsed.success) {
      const clusters = normalizeClusters(parsed.data.clusters ?? [], usable);
      if (clusters.length > 0) {
        return { clusters, dissenters: dissentersFrom(clusters, usable, parsed.data.dissenters) };
      }
    }
    logger.warn('[aggregate] stance clustering parse failed; using deterministic grouping.');
  } catch (error) {
    logger.warn('[aggregate] stance clustering call failed; using deterministic grouping:', error);
  }
  return clusterFallback(usable);
}

function buildClusterPrompt(judgments: MemberJudgment[]): string {
  const rows = judgments.map((j) => ({
    name: j.name,
    recommendation: (j.recommendation ?? '').trim(),
    probability: typeof j.probability === 'number' ? j.probability : null,
  }));
  return [
    'You are grouping advisory-board members by the SUBSTANCE of their recommendation, not their wording.',
    'Two members belong in the same cluster only when they are actually recommending the same course of action.',
    '',
    '## Member recommendations',
    JSON.stringify(rows, null, 2),
    '',
    '## Your task',
    'Group the members into the smallest set of distinct stance clusters that faithfully captures their positions. Give each cluster a short label (the stance in a few words) and a one-line representative stance. List members who stand alone as their own single-member cluster, and separately note clear dissenters from the majority.',
    '',
    '## Output contract',
    'Return ONLY a raw JSON object — no fences, no commentary. Start with `{`, end with `}`.',
    '',
    '{',
    '  "clusters": [',
    '    { "label": "short stance label", "memberNames": ["Exact Member Name"], "representativeStance": "one line" }',
    '  ],',
    '  "dissenters": ["names clearly against the majority"]',
    '}',
    '',
    'Use the EXACT member names from the input. Every member must appear in exactly one cluster.',
  ].join('\n');
}

/** Keep only clusters that reference real members; map names back to the roster. */
function normalizeClusters(raw: Array<{ label: string; memberNames?: string[]; representativeStance?: string }>, judgments: MemberJudgment[]): StanceCluster[] {
  const known = new Map(judgments.map((j) => [j.name.toLowerCase().trim(), j.name]));
  const out: StanceCluster[] = [];
  for (const c of raw) {
    const names = (c.memberNames ?? [])
      .map((n) => known.get(String(n).toLowerCase().trim()))
      .filter((n): n is string => !!n);
    if (names.length === 0) continue;
    out.push({
      label: (c.label ?? '').trim() || names.join(' / '),
      memberNames: [...new Set(names)],
      representativeStance: (c.representativeStance ?? c.label ?? '').trim(),
    });
  }
  return out;
}

function dissentersFrom(clusters: StanceCluster[], judgments: MemberJudgment[], declared?: string[]): string[] {
  if (declared && declared.length > 0) {
    const known = new Map(judgments.map((j) => [j.name.toLowerCase().trim(), j.name]));
    const mapped = declared.map((n) => known.get(String(n).toLowerCase().trim())).filter((n): n is string => !!n);
    if (mapped.length > 0) return [...new Set(mapped)];
  }
  // Deterministic: anyone not in the largest cluster.
  const largest = [...clusters].sort((a, b) => b.memberNames.length - a.memberNames.length)[0];
  if (!largest) return [];
  const inLargest = new Set(largest.memberNames);
  return judgments.map((j) => j.name).filter((n) => !inLargest.has(n));
}

/** Deterministic grouping by normalized recommendation text (LLM-free fallback). */
export function clusterFallback(judgments: MemberJudgment[]): { clusters: StanceCluster[]; dissenters: string[] } {
  const groups = new Map<string, { label: string; names: string[] }>();
  for (const j of judgments) {
    const rec = (j.recommendation ?? '').trim();
    if (!rec || j.abstain) continue;
    const key = normalizeStance(rec);
    const g = groups.get(key) ?? { label: rec, names: [] };
    g.names.push(j.name);
    groups.set(key, g);
  }
  const clusters: StanceCluster[] = [...groups.values()].map((g) => ({
    label: g.label,
    memberNames: g.names,
    representativeStance: g.label,
  }));
  clusters.sort((a, b) => b.memberNames.length - a.memberNames.length);
  const usable = judgments.filter((j) => !j.abstain && (j.recommendation ?? '').trim());
  return { clusters, dissenters: dissentersFrom(clusters, usable) };
}

function normalizeStance(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// 2. Surprisingly-Popular (deterministic)
// ---------------------------------------------------------------------------

export function surprisinglyPopular(
  judgments: MemberJudgment[],
  clusters: StanceCluster[],
  settings: AppSettings,
): { winningStance: string; method: 'surprisingly-popular' | 'confidence-weighted'; surprisinglyPopularStance?: string } {
  if (clusters.length === 0) return { winningStance: '', method: 'confidence-weighted' };
  if (clusters.length === 1) return { winningStance: clusters[0]!.label, method: 'confidence-weighted' };

  const usable = judgments.filter((j) => !j.abstain && (j.recommendation ?? '').trim());
  const N = usable.length;

  // Actual endorsement: each member belongs to the cluster listing their name,
  // else map by recommendation text similarity.
  const nameToCluster = new Map<string, number>();
  clusters.forEach((c, i) => c.memberNames.forEach((n) => nameToCluster.set(n, i)));
  const actual = clusters.map(() => 0);
  for (const j of usable) {
    let idx = nameToCluster.get(j.name);
    if (idx === undefined) idx = assignToCluster(j.recommendation ?? '', clusters);
    if (idx >= 0) actual[idx]!++;
  }

  // Predicted endorsement from metaPredictions (Prelec). Need enough signal.
  const metas = usable.map((j) => (j.metaPrediction ?? '').trim()).filter(Boolean);
  const enoughMetas =
    settings.decisionIntelligence?.aggregation !== 'confidence-weighted' &&
    metas.length >= Math.max(2, Math.ceil(N / 2));

  // Confidence-weighted plurality: highest summed probability (fallback to count).
  const score = clusters.map((c, i) => {
    const probs = usable
      .filter((j) => c.memberNames.includes(j.name) && typeof j.probability === 'number')
      .map((j) => j.probability!);
    return probs.length ? probs.reduce((a, b) => a + b, 0) : actual[i]!;
  });
  const plurality = argmax(score);

  if (!enoughMetas) {
    return { winningStance: clusters[plurality]!.label, method: 'confidence-weighted' };
  }

  // Surprisingly popular (Prelec): the stance more endorsed than predicted.
  // Compare shares, not raw counts, since not every member gives a meta-prediction.
  const predicted = clusters.map(() => 0);
  let metaCount = 0;
  for (const j of usable) {
    const meta = (j.metaPrediction ?? '').trim();
    if (!meta) continue;
    const idx = assignToCluster(meta, clusters);
    if (idx >= 0) {
      predicted[idx]!++;
      metaCount++;
    }
  }
  const sp = clusters.map((_, i) => actual[i]! / N - (metaCount ? predicted[i]! / metaCount : 0));
  const spWinner = argmax(sp);

  // Members predict the majority with one vote each, not a share distribution.
  // When they predict correctly, every minority stance looks "surprisingly
  // popular", so a lone dissenter would win. Let SP overturn the plurality only
  // when the SP stance has real support (at least two members and a third of
  // the panel). Otherwise keep the plurality and report the SP stance as a signal.
  const spSupport = actual[spWinner]!;
  const spCanWin = spWinner === plurality || (spSupport >= 2 && spSupport >= Math.ceil(N / 3));
  if (!spCanWin) {
    return {
      winningStance: clusters[plurality]!.label,
      method: 'confidence-weighted',
      surprisinglyPopularStance: clusters[spWinner]!.label,
    };
  }
  return {
    winningStance: clusters[spWinner]!.label,
    method: 'surprisingly-popular',
    surprisinglyPopularStance: clusters[spWinner]!.label,
  };
}

/** Best-overlap cluster for a free-text stance; -1 when nothing overlaps. */
export function assignToCluster(text: string, clusters: StanceCluster[]): number {
  const tokens = tokenize(text);
  if (tokens.size === 0) return -1;
  let best = -1;
  let bestScore = 0;
  clusters.forEach((c, i) => {
    const clusterTokens = tokenize(`${c.label} ${c.representativeStance}`);
    let score = 0;
    for (const t of tokens) if (clusterTokens.has(t)) score++;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
  );
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'will', 'that', 'this', 'they', 'them', 'are', 'was',
  'should', 'would', 'could', 'recommend', 'recommends', 'recommendation', 'member',
  'members', 'most', 'likely', 'their', 'into', 'from', 'have', 'has',
]);

function argmax(arr: number[]): number {
  let idx = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i]! > arr[idx]!) idx = i;
  return idx;
}

// ---------------------------------------------------------------------------
// 3. Confidence aggregation (deterministic)
// ---------------------------------------------------------------------------

export function aggregateConfidence(
  judgments: MemberJudgment[],
  winningMemberNames: string[],
): { panelProbability: number; verbalBand: string; dispersion: number; lowConfidenceFlag: boolean; sampleSize: number } {
  const inCluster = judgments.filter(
    (j) => winningMemberNames.includes(j.name) && typeof j.probability === 'number' && !j.abstain,
  );
  const pool = (inCluster.length > 0 ? inCluster : judgments).filter(
    (j) => typeof j.probability === 'number' && !j.abstain,
  );
  const probs = pool.map((j) => j.probability!);

  if (probs.length === 0) {
    return { panelProbability: 50, verbalBand: verbalBand(50), dispersion: 0, lowConfidenceFlag: true, sampleSize: 0 };
  }

  // Down-shrink each raw probability toward 50 to counter RLHF overconfidence.
  const shrunk = probs.map(shrink);
  const mean = average(shrunk);

  // Dispersion measured on the RAW member probabilities — the honest spread.
  const dispersion = stdev(probs);

  // Mild extremizing, scaled by sample size (more independent voters → a touch
  // more confidence). Reduced for tiny panels.
  const extremized = extremize(mean, probs.length);

  const lowConfidenceFlag = extremized >= HIGH_MEAN_THRESHOLD && dispersion >= HIGH_DISPERSION_THRESHOLD;

  return {
    panelProbability: Math.round(clamp(extremized, 1, 99)),
    verbalBand: verbalBand(extremized),
    dispersion: Math.round(dispersion),
    lowConfidenceFlag,
    sampleSize: probs.length,
  };
}

export function shrink(p: number): number {
  return 50 + (p - 50) * SHRINK_FACTOR;
}

function extremize(mean: number, n: number): number {
  // factor 1.0 at n=1, rising to a 1.4 cap — small panels barely move.
  const factor = 1 + Math.min(0.4, Math.max(0, (n - 1) * 0.1));
  return clamp(50 + (mean - 50) * factor, 1, 99);
}

function average(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function stdev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = average(arr);
  const variance = arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** ICD-203 / Kent WEP verbal probability bands. */
export function verbalBand(p: number): string {
  if (p >= 90) return 'almost certain';
  if (p >= 75) return 'very likely';
  if (p >= 60) return 'likely';
  if (p >= 55) return 'lean';
  if (p >= 45) return 'toss-up';
  if (p >= 30) return 'unlikely';
  if (p >= 15) return 'very unlikely';
  return 'almost no chance';
}

// ---------------------------------------------------------------------------
// telemetry
// ---------------------------------------------------------------------------

function logAggregateUsage(
  storage: StorageService,
  input: {
    discussionId?: string;
    model: string;
    usage: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number } | undefined;
    costUsd: number;
  },
): void {
  const promptTokenCount =
    (input.usage?.input_tokens ?? 0) +
    (input.usage?.cache_creation_input_tokens ?? 0) +
    (input.usage?.cache_read_input_tokens ?? 0);
  const candidatesTokenCount = input.usage?.output_tokens ?? 0;
  const log: TokenUsageLog = {
    id: generateUUID(),
    discussionId: input.discussionId,
    feature: 'discussions',
    operationType: 'aggregate_cluster',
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
    logger.debug('[aggregate] token-usage log failed (non-blocking):', err);
  });
}
