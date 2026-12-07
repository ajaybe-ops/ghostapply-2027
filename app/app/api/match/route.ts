import { type NextRequest } from 'next/server';
import { matchRequestSchema, type MatchRunResult } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const { user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = matchRequestSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid match request', 422);

  try {
    const result = await callWorker<MatchRunResult>('/v1/match', {
      user_id: user.id,
      ...parsed.data,
    });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Matcher failed', 502);
  }
}
