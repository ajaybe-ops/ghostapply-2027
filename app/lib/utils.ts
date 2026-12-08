import { clsx, type ClassValue } from 'clsx';
import { formatDistanceToNow } from 'date-fns';
import { twMerge } from 'tailwind-merge';

// Re-export the formatting helpers the worker and UI must agree on.
export { formatSalary, initials, scoreBand } from '@ghostapply/shared';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return '—';
  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true });
  } catch {
    return '—';
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return '—';
  }
}

export function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

/**
 * Only allow same-origin redirects after auth.
 *
 * A naive `startsWith('/')` check is not enough: browsers normalise `/\evil.com`
 * (and paths containing tabs or newlines) into a protocol-relative URL, so a
 * crafted `next` parameter can still leave the site. Parse the value against a
 * throwaway origin and keep only the path, query and hash.
 */
export function safeNext(value: string | null | undefined): string {
  const fallback = '/dashboard';
  if (!value) return fallback;
  // Control characters and backslashes are the two ways browsers turn a path
  // into an authority component.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;

  try {
    const url = new URL(value, 'https://app.invalid');
    if (url.origin !== 'https://app.invalid') return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
