import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Uniform API envelope: { ok, data } or { ok, error, code }. */
export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(message: string, status = 400, code?: string) {
  return NextResponse.json({ ok: false, error: message, code }, { status });
}

/**
 * Returns the authenticated Supabase user or null.
 *
 * Precedence matters: an explicit bearer token wins over a cookie so a native
 * client can call the same route as the web app without a second code path.
 * The token is verified with `getUser(token)`, which checks the JWT signature
 * and expiry against Supabase — it is not trusted just because it is present.
 */
export async function getSessionUser() {
  const authorization = headers().get('authorization');
  const accessToken =
    authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : null;

  const supabase = createClient(accessToken ?? undefined);
  const {
    data: { user },
  } = accessToken
    ? await supabase.auth.getUser(accessToken)
    : await supabase.auth.getUser();
  return { supabase, user };
}

export function errorMessage(error: unknown, fallback = 'Unexpected error'): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return fallback;
}

/** Constant-time bearer check for cron endpoints. */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const actual = Buffer.from(header);
  const wanted = Buffer.from(expected);

  // timingSafeEqual throws on different lengths, so compare length first. The
  // length itself is not secret (it only reveals the bearer prefix).
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}
