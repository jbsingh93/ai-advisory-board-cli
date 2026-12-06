import { describe, expect, it } from 'vitest';
import {
  aggregateConfidence,
  assignToCluster,
  clusterFallback,
  shrink,
  stdev,
  surprisinglyPopular,
  toJudgments,
  verbalBand,
  type MemberJudgment,
} from '../aggregate.js';
import { stanceClusteringPayloadSchema } from '../../parsing/llm-response-schemas.js';
import { DEFAULT_SETTINGS, type AppSettings, type Response, type StanceCluster } from '../../../storage/types.js';

const SETTINGS: AppSettings = DEFAULT_SETTINGS;

function cluster(label: string, names: string[], rep = label): StanceCluster {
  return { label, memberNames: names, representativeStance: rep };
}

describe('surprisinglyPopular', () => {
  // Canonical Prelec setup: the majority over-predicts itself, so the informed
  // minority stance is "surprisingly popular" (actual > predicted) and wins.
  const clusters = [
    cluster('ship now', ['A', 'B', 'C'], 'ship the pivot now'),
    cluster('wait', ['D'], 'wait and gather data'),
  ];

  it('elevates the informed minority when it has real support and the majority over-predicts itself', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'ship now', metaPrediction: 'most will ship the pivot now' },
      { name: 'B', recommendation: 'ship now', metaPrediction: 'others will ship the pivot now' },
      { name: 'C', recommendation: 'ship now', metaPrediction: 'they will ship the pivot now' },
      { name: 'E', recommendation: 'ship now', metaPrediction: 'they will ship the pivot now' },
      { name: 'D', recommendation: 'wait', metaPrediction: 'they will mostly ship the pivot now' },
      { name: 'F', recommendation: 'wait', metaPrediction: 'most ship the pivot now' },
    ];
    const sixClusters: StanceCluster[] = [
      { label: 'ship now', memberNames: ['A', 'B', 'C', 'E'], representativeStance: 'ship the pivot now' },
      { label: 'wait', memberNames: ['D', 'F'], representativeStance: 'wait a quarter' },
    ];
    const out = surprisinglyPopular(judgments, sixClusters, SETTINGS);
    expect(out.method).toBe('surprisingly-popular');
    expect(out.winningStance).toBe('wait');
    expect(out.surprisinglyPopularStance).toBe('wait');
  });

  it('never lets a lone dissenter win just because everyone predicted the majority', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'ship now', metaPrediction: 'most will ship the pivot now' },
      { name: 'B', recommendation: 'ship now', metaPrediction: 'others will ship the pivot now' },
      { name: 'C', recommendation: 'ship now', metaPrediction: 'they will ship the pivot now' },
      { name: 'D', recommendation: 'wait', metaPrediction: 'they will mostly ship the pivot now' },
    ];
    const out = surprisinglyPopular(judgments, clusters, SETTINGS);
    expect(out.method).toBe('confidence-weighted');
    expect(out.winningStance).toBe('ship now');
    // Still reported, so the verdict can mention the signal.
    expect(out.surprisinglyPopularStance).toBe('wait');
  });

  it('falls back to confidence-weighted plurality when meta-predictions are missing', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'ship now', probability: 80 },
      { name: 'B', recommendation: 'ship now', probability: 75 },
      { name: 'C', recommendation: 'ship now', probability: 70 },
      { name: 'D', recommendation: 'wait', probability: 90 },
    ];
    const out = surprisinglyPopular(judgments, clusters, SETTINGS);
    expect(out.method).toBe('confidence-weighted');
    // ship-now's summed probability (225) beats wait's single 90.
    expect(out.winningStance).toBe('ship now');
  });

  it('honours the confidence-weighted aggregation setting even with meta-predictions', () => {
    const cw: AppSettings = {
      ...SETTINGS,
      decisionIntelligence: { ...SETTINGS.decisionIntelligence!, aggregation: 'confidence-weighted' },
    };
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'ship now', probability: 80, metaPrediction: 'most will ship the pivot now' },
      { name: 'B', recommendation: 'ship now', probability: 75, metaPrediction: 'others will ship the pivot now' },
      { name: 'C', recommendation: 'ship now', probability: 70, metaPrediction: 'they will ship the pivot now' },
      { name: 'D', recommendation: 'wait', probability: 90, metaPrediction: 'they will mostly ship the pivot now' },
    ];
    const out = surprisinglyPopular(judgments, clusters, cw);
    expect(out.method).toBe('confidence-weighted');
    expect(out.winningStance).toBe('ship now');
  });
});

describe('aggregateConfidence', () => {
  it('down-shrinks raw probabilities toward 50 and mildly extremizes', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'go', probability: 80 },
      { name: 'B', recommendation: 'go', probability: 80 },
      { name: 'C', recommendation: 'go', probability: 80 },
    ];
    const out = aggregateConfidence(judgments, ['A', 'B', 'C']);
    // shrink(80)=74; extremize(74, n=3) with factor 1.2 → 78.8 → 79.
    expect(out.panelProbability).toBe(79);
    expect(out.panelProbability).toBeLessThan(80); // never inflates a raw 80 to ≥80
    expect(out.dispersion).toBe(0);
    expect(out.lowConfidenceFlag).toBe(false);
    expect(out.verbalBand).toBe('very likely');
    expect(out.sampleSize).toBe(3);
  });

  it('raises lowConfidenceFlag on the dangerous confident-but-split case', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'go', probability: 95 },
      { name: 'B', recommendation: 'go', probability: 95 },
      { name: 'C', recommendation: 'go', probability: 45 },
    ];
    const out = aggregateConfidence(judgments, ['A', 'B', 'C']);
    expect(out.panelProbability).toBeGreaterThanOrEqual(70); // high mean
    expect(out.dispersion).toBeGreaterThanOrEqual(20); // high spread
    expect(out.lowConfidenceFlag).toBe(true);
  });

  it('ignores abstainers and members with no probability', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'go', probability: 70 },
      { name: 'B', recommendation: 'go', abstain: true, probability: 99 },
      { name: 'C', recommendation: 'go' },
    ];
    const out = aggregateConfidence(judgments, ['A', 'B', 'C']);
    expect(out.sampleSize).toBe(1);
  });

  it('returns a neutral toss-up when nobody gave a probability', () => {
    const judgments: MemberJudgment[] = [{ name: 'A', recommendation: 'go' }];
    const out = aggregateConfidence(judgments, ['A']);
    expect(out.panelProbability).toBe(50);
    expect(out.verbalBand).toBe('toss-up');
    expect(out.lowConfidenceFlag).toBe(true);
    expect(out.sampleSize).toBe(0);
  });
});

describe('clusterFallback (deterministic grouping)', () => {
  it('groups members by normalized recommendation and excludes abstainers', () => {
    const judgments: MemberJudgment[] = [
      { name: 'A', recommendation: 'Ship now!' },
      { name: 'B', recommendation: 'ship now' },
      { name: 'C', recommendation: 'Wait' },
      { name: 'D', recommendation: 'maybe', abstain: true },
    ];
    const { clusters, dissenters } = clusterFallback(judgments);
    expect(clusters).toHaveLength(2);
    expect(clusters[0]!.memberNames).toEqual(['A', 'B']); // largest first
    expect(dissenters).toContain('C');
    expect(dissenters).not.toContain('D'); // abstainer excluded entirely
  });
});

describe('stanceClusteringPayloadSchema parse tolerance', () => {
  it('tolerates missing optional fields and coerces member-name lists', () => {
    const parsed = stanceClusteringPayloadSchema.safeParse({
      clusters: [{ label: 'ship', memberNames: ['A', 'B'] }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.clusters?.[0]?.representativeStance).toBeUndefined();
      expect(parsed.data.dissenters).toBeUndefined();
    }
  });
});

describe('helpers', () => {
  it('shrink pulls toward 50', () => {
    expect(shrink(100)).toBe(90);
    expect(shrink(50)).toBe(50);
    expect(shrink(0)).toBe(10);
  });

  it('verbalBand maps to ICD-203 bands', () => {
    expect(verbalBand(96)).toBe('almost certain');
    expect(verbalBand(80)).toBe('very likely');
    expect(verbalBand(65)).toBe('likely');
    expect(verbalBand(56)).toBe('lean');
    expect(verbalBand(50)).toBe('toss-up');
    expect(verbalBand(35)).toBe('unlikely');
    expect(verbalBand(20)).toBe('very unlikely');
    expect(verbalBand(5)).toBe('almost no chance');
  });

  it('assignToCluster picks the best token overlap, -1 on no overlap', () => {
    const clusters = [cluster('ship now', ['A'], 'ship the pivot now'), cluster('wait', ['B'], 'wait and gather data')];
    expect(assignToCluster('we should ship the pivot now', clusters)).toBe(0);
    expect(assignToCluster('let us wait and gather more data', clusters)).toBe(1);
    expect(assignToCluster('xyz', clusters)).toBe(-1);
  });

  it('stdev is 0 for identical values and positive for spread', () => {
    expect(stdev([5, 5, 5])).toBe(0);
    expect(stdev([0, 100])).toBeGreaterThan(0);
  });
});

describe('toJudgments', () => {
  it('projects structuredData fields off responses', () => {
    const responses: Response[] = [
      {
        memberId: 'm1',
        memberName: 'A',
        content: 'x',
        timestamp: '',
        order: 1,
        roundNumber: 1,
        turnNumber: 1,
        isFollowUp: false,
        referencedMembers: [],
        sentiment: 'constructive',
        topicTags: [],
        structuredData: { recommendation: 'go', probability: 70, metaPrediction: 'others go', abstain: false },
      },
    ];
    const [j] = toJudgments(responses);
    expect(j).toEqual({ name: 'A', recommendation: 'go', probability: 70, metaPrediction: 'others go', abstain: false });
  });
});
