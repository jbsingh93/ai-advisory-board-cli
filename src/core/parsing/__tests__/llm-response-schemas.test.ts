import { describe, expect, it } from 'vitest';
import {
  boardVerdictPayloadSchema,
  discussionFramePayloadSchema,
  preMortemPayloadSchema,
  structuredResponsePayloadSchema,
} from '../llm-response-schemas.js';

describe('structuredResponsePayloadSchema — Phase 9 calibrated fields', () => {
  it('parses the new calibrated-judgment fields', () => {
    const parsed = structuredResponsePayloadSchema.safeParse({
      response: 'ship it',
      recommendation: 'Ship usage-based pricing',
      probability: 72,
      referenceClass: 'SMB SaaS pricing migrations',
      metaPrediction: 'Others will say wait',
      whatWouldChangeMyMind: ['churn spikes', 'CAC doubles'],
      pTrue: 0.7,
      abstain: false,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.recommendation).toBe('Ship usage-based pricing');
      expect(parsed.data.probability).toBe(72);
      expect(parsed.data.whatWouldChangeMyMind).toEqual(['churn spikes', 'CAC doubles']);
    }
  });

  it('tolerates legacy payloads that omit all new fields', () => {
    const parsed = structuredResponsePayloadSchema.safeParse({ response: 'just prose', confidence: 80 });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.recommendation).toBeUndefined();
      expect(parsed.data.probability).toBeUndefined();
    }
  });

  it('coerces string numbers and enforces pTrue 0-1 bounds', () => {
    const ok = structuredResponsePayloadSchema.safeParse({ response: 'x', probability: '55', pTrue: '0.4' });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.probability).toBe(55);
      expect(ok.data.pTrue).toBe(0.4);
    }
    // A bad calibrated field is dropped; the rest of the member's answer survives.
    const bad = structuredResponsePayloadSchema.safeParse({ response: 'x', keyPoints: ['k'], pTrue: 1.5 });
    expect(bad.success).toBe(true);
    if (bad.success) {
      expect(bad.data.pTrue).toBeUndefined();
      expect(bad.data.keyPoints).toEqual(['k']);
    }
  });

  it('keeps the member answer when calibrated fields come back malformed', () => {
    const parsed = structuredResponsePayloadSchema.safeParse({
      response: 'x',
      actionSteps: ['do it'],
      probability: null,
      recommendation: null,
      abstain: 'maybe',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.probability).toBeUndefined();
      expect(parsed.data.recommendation).toBeUndefined();
      expect(parsed.data.actionSteps).toEqual(['do it']);
    }
  });

  it('reads "75%" as 75 and a 0-100 pTrue as a fraction', () => {
    const parsed = structuredResponsePayloadSchema.safeParse({ response: 'x', probability: '75%', pTrue: 75 });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.probability).toBe(75);
      expect(parsed.data.pTrue).toBe(0.75);
    }
  });
});

describe('new Decision Intelligence payload schemas', () => {
  it('discussionFramePayloadSchema parses and tolerates partials', () => {
    const parsed = discussionFramePayloadSchema.safeParse({
      decision: 'Move SMB to usage-based pricing?',
      alternatives: ['keep seat-based', 'hybrid', 'usage-based'],
      domainValidity: 'wicked',
      doorType: 'two-way',
    });
    expect(parsed.success).toBe(true);
    const empty = discussionFramePayloadSchema.safeParse({});
    expect(empty.success).toBe(true);
  });

  it('preMortemPayloadSchema parses nested failure modes and assumption statuses', () => {
    const parsed = preMortemPayloadSchema.safeParse({
      failureModes: [{ mode: 'churn', mitigation: 'grandfather', earlyWarningSignpost: 'NRR dip' }],
      keyAssumptions: [{ assumption: 'demand is elastic', status: 'caveated' }],
      strongestCounterCase: 'seat-based is sticky',
    });
    expect(parsed.success).toBe(true);
  });

  it('boardVerdictPayloadSchema parses a rich verdict and bounds the self-rating', () => {
    const parsed = boardVerdictPayloadSchema.safeParse({
      recommendation: 'Ship usage-based for SMB in Q3',
      confidence: { panelProbability: 68, verbalBand: 'likely', dispersion: 12, basis: 'panel' },
      weakestLink: { element: 'information', note: 'no churn data' },
      decisionQualitySelfRating: 75,
    });
    expect(parsed.success).toBe(true);
    // Out-of-range or unknown values drop the field, never the whole verdict.
    const bad = boardVerdictPayloadSchema.safeParse({
      recommendation: 'ship',
      decisionQualitySelfRating: 150,
      weakestLink: { element: 'information gap', note: 'n' },
      evaluation: { matrix: [[1, 'high']] },
    });
    expect(bad.success).toBe(true);
    if (bad.success) {
      expect(bad.data.recommendation).toBe('ship');
      expect(bad.data.decisionQualitySelfRating).toBeUndefined();
      expect(bad.data.weakestLink?.element).toBeUndefined();
      expect(bad.data.weakestLink?.note).toBe('n');
      expect(bad.data.evaluation?.matrix).toBeUndefined();
    }
  });
});
