import { type NextRequest } from 'next/server';
import { statusUpdateSchema } from '@ghostapply/shared';
import { createAdminClient } from '@/lib/supabase/admin';
import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('Expected JSON body');
  }
  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid status', 422);

  const patch: Record<string, unknown> = { status: parsed.data.status };
  if (parsed.data.status === 'submitted') patch.applied_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('applications')
    .update(patch)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select('*, jobs(*)')
    .maybeSingle();

  if (error) return fail(error.message, 500);
  if (!data) return fail('Application not found', 404);

  try {
    const admin = createAdminClient();
    await admin.from('events').insert({
      user_id: user.id,
      application_id: data.id,
      job_id: data.job_id,
      type: 'status_manual',
      payload: { status: parsed.data.status, note: parsed.data.note ?? null },
    });
  } catch {
    // Audit logging is best-effort; the status change already succeeded.
  }

  return ok(data);
}
