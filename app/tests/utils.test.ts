import { describe, expect, it } from 'vitest';
import { safeNext, truncate } from '@/lib/utils';

describe('safeNext', () => {
  it('accepts internal paths', () => {
    expect(safeNext('/dashboard/matches')).toBe('/dashboard/matches');
  });

  it('rejects absolute URLs', () => {
    expect(safeNext('https://evil.example')).toBe('/dashboard');
  });

  it('rejects protocol-relative URLs', () => {
    expect(safeNext('//evil.example')).toBe('/dashboard');
  });

  it('rejects backslash redirects browsers would normalise', () => {
    expect(safeNext('/\\evil.example')).toBe('/dashboard');
    expect(safeNext('/\\/evil.example')).toBe('/dashboard');
  });

  it('rejects control characters used to smuggle an authority', () => {
    expect(safeNext('/\t/evil.example')).toBe('/dashboard');
    expect(safeNext('/dashboard\u0000')).toBe('/dashboard');
  });

  it('keeps the query string and hash of an internal path', () => {
    expect(safeNext('/dashboard/jobs?q=python#top')).toBe('/dashboard/jobs?q=python#top');
  });

  it('rejects javascript: payloads', () => {
    expect(safeNext('javascript:alert(1)')).toBe('/dashboard');
  });

  it('defaults when empty', () => {
    expect(safeNext(null)).toBe('/dashboard');
  });
});

describe('truncate', () => {
  it('leaves short strings alone', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('appends an ellipsis and never exceeds the limit', () => {
    const result = truncate('a'.repeat(50), 10);
    expect(result.length).toBe(10);
    expect(result.endsWith('…')).toBe(true);
  });
});
