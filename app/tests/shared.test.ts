import { describe, expect, it } from 'vitest';
import {
  combineScores,
  dedupeHash,
  formatSalary,
  initials,
  jobQuerySchema,
  normalizeKeyPart,
  scoreBand,
} from '@ghostapply/shared';

describe('dedupeHash', () => {
  it('matches the Python worker implementation byte-for-byte', () => {
    // Constant is asserted in worker/tests/test_dedupe.py too.
    expect(dedupeHash('Acme, Inc.', 'Senior Engineer', 'Remote')).toBe('e30f547bfde10804');
  });

  it('ignores case, accents and punctuation', () => {
    expect(dedupeHash('Acme, Inc.', 'Senior Engineer', 'Remote')).toBe(
      dedupeHash('acme inc', 'senior engineer', 'remote'),
    );
  });

  it('changes when the location changes', () => {
    expect(dedupeHash('Acme', 'Engineer', 'Remote')).not.toBe(
      dedupeHash('Acme', 'Engineer', 'Berlin'),
    );
  });

  it('normalises accents away', () => {
    expect(normalizeKeyPart('Zürich')).toBe('zurich');
  });
});

describe('combineScores', () => {
  it('falls back to the semantic score without an LLM score', () => {
    expect(combineScores(0.7, null)).toBe(70);
  });

  it('blends 65/35', () => {
    expect(combineScores(0.7, 10)).toBe(80.5);
  });

  it('clamps out-of-range LLM scores', () => {
    expect(combineScores(0.7, 99)).toBe(combineScores(0.7, 10));
    expect(combineScores(0.7, -4)).toBe(combineScores(0.7, 0));
  });
});

describe('scoreBand', () => {
  it('labels the top band', () => {
    expect(scoreBand(95).label).toBe('Excellent');
  });
  it('labels a weak score', () => {
    expect(scoreBand(12).label).toBe('Low');
  });
});

describe('formatSalary', () => {
  it('returns null when both bounds are missing', () => {
    expect(formatSalary(null, null)).toBeNull();
  });
  it('renders a range', () => {
    const value = formatSalary(90_000, 130_000, 'USD');
    expect(value).toContain('–');
    expect(value).toMatch(/\$/);
  });
});

describe('initials', () => {
  it('uses the name when available', () => {
    expect(initials('Ada Lovelace', 'ada@example.com')).toBe('AL');
  });
  it('falls back to the email local part', () => {
    expect(initials(null, 'ada.lovelace@example.com')).toBe('AL');
  });
});

describe('jobQuerySchema', () => {
  it('parses remote=false as false rather than truthy', () => {
    const parsed = jobQuerySchema.parse({ remote: 'false' });
    expect(parsed.remote).toBe(false);
  });
  it('parses remote=true as true', () => {
    expect(jobQuerySchema.parse({ remote: 'true' }).remote).toBe(true);
  });
  it('defaults pagination', () => {
    const parsed = jobQuerySchema.parse({});
    expect(parsed.limit).toBe(50);
    expect(parsed.offset).toBe(0);
  });
  it('rejects an oversized page size', () => {
    expect(jobQuerySchema.safeParse({ limit: '5000' }).success).toBe(false);
  });
});
