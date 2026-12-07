import { type NextRequest } from 'next/server';
import { profileUpdateSchema } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('Expected JSON body');
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? 'Invalid profile payload', 422);
  }
  if (Object.keys(parsed.data).length === 0) return fail('Nothing to update');

  const { data, error } = await supabase
    .from('profiles')
    .update(parsed.data)
    .eq('id', user.id)
    .select('*')
    .single();

  if (error) return fail(error.message, 500);
  return ok(data);
}
