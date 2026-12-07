import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Uniform API envelope: { ok, data } or { ok, error, code }. */
export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(message: string, status = 400, code?: string) {
  return NextResponse.json({ ok: false, error: message, code }, { status });
}

/** Returns the authenticated Supabase user or null. */
export async function getSessionUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export function errorMessage(error: unknown, fallback = 'Unexpected error'): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return fallback;
}

/** Constant-time-ish bearer check for cron endpoints. */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get('authorization') ?? '';
  return Boolean(secret && header === `Bearer ${secret}`);
}
