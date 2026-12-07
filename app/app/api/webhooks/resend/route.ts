import crypto from 'node:crypto';
import { fail, ok } from '@/lib/api';

export const runtime = 'nodejs';

function verifySvix(secret: string, headers: Headers, body: string): boolean {
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signatureHeader = headers.get('svix-signature');
  if (!id || !timestamp || !signatureHeader) return false;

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

/** Resend delivery/bounce webhook. Signature is verified when configured. */
export async function POST(request: Request) {
  const body = await request.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (secret && !verifySvix(secret, request.headers, body)) {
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
