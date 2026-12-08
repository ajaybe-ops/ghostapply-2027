import crypto from 'node:crypto';
import type { ApiResponse } from '@ghostapply/shared';

const BASE = process.env.WORKER_BASE_URL ?? 'http://127.0.0.1:8001';
const SECRET = process.env.WORKER_SHARED_SECRET ?? '';

/**
 * Operator-facing explanation for an unreachable worker. A Vercel-only
 * deployment has no worker yet, which is a configuration state — not a crash.
 */
function workerHint(): string {
  if (!process.env.WORKER_BASE_URL && process.env.NODE_ENV === 'production') {
    return 'The Python worker is not deployed for this site yet. Deploy infra/render.yaml on Render, then set WORKER_BASE_URL and WORKER_SHARED_SECRET in Vercel.';
  }
  return `Cannot reach the worker at ${BASE}. Start it with pnpm dev, or set WORKER_BASE_URL.`;
}

/**
 * Call the FastAPI worker with an HMAC-signed request.
 * Signature = hex(hmac_sha256(secret, `${timestamp}.${rawBody}`)).
 */
export async function callWorker<T>(path: string, body: unknown): Promise<T> {
  if (!SECRET) {
    throw new Error('WORKER_SHARED_SECRET is not configured');
  }
  const payload = JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(`${timestamp}.${payload}`)
    .digest('hex');

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-worker-timestamp': timestamp,
        'x-worker-signature': signature,
      },
      body: payload,
      cache: 'no-store',
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new Error(workerHint());
  }

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === 'object' && 'detail' in parsed
        ? String((parsed as { detail: unknown }).detail)
        : `Worker error ${response.status}`;
    throw new Error(detail);
  }
  return parsed as T;
}

/** Best-effort health probe used by /api/health and the cron warm-up. */
export async function workerHealth(): Promise<{ ok: boolean; detail?: string }> {
  try {
    const response = await fetch(`${BASE}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return { ok: response.ok };
  } catch {
    return { ok: false, detail: workerHint() };
  }
}

export type WorkerEnvelope<T> = ApiResponse<T>;
