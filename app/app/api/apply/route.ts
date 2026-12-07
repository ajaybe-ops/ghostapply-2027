import { type NextRequest } from 'next/server';
import { applyRequestSchema, type ApplyResult } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 180;

export async function POST(request: NextRequest) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('Expected JSON body');
  }
  const parsed = applyRequestSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid apply request', 422);

  const { data: application } = await supabase
    .from('applications')
    .select('id')
    .eq('id', parsed.data.application_id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!application) return fail('Application not found', 404);

  try {
    const result = await callWorker<ApplyResult>('/v1/apply', {
      application_id: parsed.data.application_id,
      confirm: parsed.data.confirm,
    });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Apply failed', 502);
  }
}
