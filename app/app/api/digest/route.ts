import type { DigestResult } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 120;

/** Manual "email me now" trigger from the dashboard. */
export async function POST() {
  const { user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  try {
    const result = await callWorker<DigestResult>('/v1/digest', { user_id: user.id });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Digest failed', 502);
  }
}
