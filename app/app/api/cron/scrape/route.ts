import type { ScrapeResult } from '@ghostapply/shared';
import { fail, isCronAuthorized, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * Cron entrypoint. GitHub Actions is the primary scheduler because Vercel
 * Hobby caps functions at 60 s; see docs/DEPLOY.md. The worker performs the
 * long-running scrape + match and returns a summary.
 */
export async function POST(request: Request) {
  if (!isCronAuthorized(request)) return fail('Unauthorized', 401);

  try {
    const result = await callWorker<{ scrape: ScrapeResult; users: number }>('/v1/autopilot', {
      match: true,
      digest: false,
      imap: false,
      learning: false,
    });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Scrape failed', 502);
  }
}
