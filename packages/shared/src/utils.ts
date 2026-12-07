import { SCORE_BANDS } from './constants';

/** Lowercase, strip accents and punctuation so "Acme, Inc." == "acme inc". */
export function normalizeKeyPart(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * FNV-1a 64-bit hash rendered as 16 hex chars.
 * Kept dependency-free and deterministic; the Python worker implements the
 * exact same algorithm in `app/scrapers/base.py`.
 */
export function dedupeHash(company: string, title: string, location: string | null): string {
  const key = [company, title, location ?? ''].map(normalizeKeyPart).join('|');
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= BigInt(key.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/** 0.65 semantic + 0.35 LLM, both normalised to 0–100. */
export function combineScores(semantic0to1: number, llm0to10: number | null): number {
  const semantic = clamp(semantic0to1 * 100);
  if (llm0to10 === null) return Math.round(semantic * 10) / 10;
  const llm = clamp(llm0to10, 0, 10) * 10;
  return Math.round((semantic * 0.65 + llm * 0.35) * 10) / 10;
}

export function scoreBand(score: number): { label: string; tone: string } {
  const band = SCORE_BANDS.find((b) => score >= b.min);
  return band ?? SCORE_BANDS[SCORE_BANDS.length - 1]!;
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency = 'USD',
): string | null {
  if (min === null && max === null) return null;
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      notation: n >= 1000 ? 'compact' : 'standard',
    }).format(n);
  if (min !== null && max !== null) return `${fmt(min)} – ${fmt(max)}`;
  return fmt((min ?? max) as number);
}

export function initials(name: string | null, email: string): string {
  const source = name?.trim() || email.split('@')[0] || '?';
  return source
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}
