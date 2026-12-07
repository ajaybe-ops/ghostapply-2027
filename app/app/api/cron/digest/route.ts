import type { DigestResult } from '@ghostapply/shared';
import { fail, isCronAuthorized, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isCronAuthorized(request)) return fail('Unauthorized', 401);

  try {
    const result = await callWorker<{
      digest: DigestResult | null;
      imap: Record<string, unknown> | null;
      learning: Record<string, unknown> | null;
    }>('/v1/autopilot', {
      match: false,
      digest: true,
      imap: true,
      learning: true,
    });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Digest failed', 502);
  }
}
