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
