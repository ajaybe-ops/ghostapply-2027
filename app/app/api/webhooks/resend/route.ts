import crypto from 'node:crypto';
import { fail, ok } from '@/lib/api';

export const runtime = 'nodejs';

/** Svix rejects signed payloads older than five minutes. */
const TOLERANCE_SECONDS = 300;

function verifySvix(secret: string, headers: Headers, body: string): boolean {
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signatureHeader = headers.get('svix-signature');
  if (!id || !timestamp || !signatureHeader) return false;

  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt)) return false;
  if (Math.abs(Date.now() / 1000 - sentAt) > TOLERANCE_SECONDS) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = crypto
    .createHmac('sha256', key)
    .update(`${id}.${timestamp}.${body}`)
    .digest('base64');

  return signatureHeader
    .split(' ')
    .map((part) => part.split(',')[1])
    .filter((value): value is string => Boolean(value))
    .some((value) => {
      const a = Buffer.from(value);
      const b = Buffer.from(expected);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
}

/** Resend delivery/bounce webhook. Fails closed when no signing secret is set. */
export async function POST(request: Request) {
  const body = await request.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET;

  if (!secret) {
    // Accepting unsigned deliveries would let anyone forge bounce events. The
    // endpoint is useless until Resend is configured, so refuse instead.
    return fail('Webhook is not configured', 503);
  }
  if (!verifySvix(secret, request.headers, body)) {
    return fail('Invalid webhook signature', 401);
  }

  let event: Record<string, unknown> = {};
  try {
    event = JSON.parse(body) as Record<string, unknown>;
  } catch {
    return fail('Invalid JSON');
  }

  // Delivery events are informational; IMAP is the source of truth for replies.
  return ok({ received: true, type: event.type ?? null });
}
