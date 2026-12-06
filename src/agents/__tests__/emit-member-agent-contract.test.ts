import { describe, expect, it, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emitMemberAgentFile, memberAgentSlug } from '../emit-member-agent.js';
import type { AdvisoryBoardMember } from '../../storage/types.js';

const MEMBER: AdvisoryBoardMember = {
  id: 'm1',
  name: 'Alexandra Chen',
  title: 'CFA',
  expertise: ['capital allocation', 'risk'],
  persona: 'methodical analyst',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const dirs: string[] = [];
function emitToTemp(): string {
  const root = mkdtempSync(join(tmpdir(), 'aab-emit-'));
  dirs.push(root);
  const { path } = emitMemberAgentFile(MEMBER, { projectRoot: root });
  return readFileSync(path, 'utf8');
}

afterEach(() => {
  for (const d of dirs.splice(0)) {
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});

describe('emitMemberAgentFile — Phase 9 calibrated contract', () => {
  it('includes the calibrated-judgment fields in the JSON contract', () => {
    const body = emitToTemp();
    for (const field of ['recommendation', 'probability', 'referenceClass', 'metaPrediction', 'whatWouldChangeMyMind', 'pTrue', 'abstain']) {
      expect(body).toContain(`"${field}"`);
    }
  });

  it('carries the WEP calibration anchor and a self-check tail', () => {
    const body = emitToTemp();
    expect(body).toContain('Calibrated judgment');
    expect(body).toContain("bet your comp"); // WEP anchor
    expect(body).toContain('referenceClass'); // self-check references the base rate
  });

  it('does not inject a harmful forced step-by-step procedure (reasoning-era hygiene)', () => {
    const body = emitToTemp();
    expect(body.toLowerCase()).not.toContain('think step by step');
    expect(body.toLowerCase()).not.toContain('step-by-step');
  });

  it('still preserves the AAB:GENERATED marker and slug frontmatter', () => {
    const body = emitToTemp();
    expect(body).toContain('# AAB:GENERATED');
    expect(body).toContain(`name: ${memberAgentSlug(MEMBER.name)}`);
  });
});
