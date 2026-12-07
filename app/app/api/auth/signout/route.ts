import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';

export async function POST() {
  const { supabase } = await getSessionUser();
  const { error } = await supabase.auth.signOut();
  if (error) return fail(error.message, 500);
  return ok({ signedOut: true });
}
