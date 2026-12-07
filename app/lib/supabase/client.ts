import { createBrowserClient } from '@supabase/ssr';

/**
 * Browser client. Uses the anon key and the signed-in user's cookies; every
 * query is constrained by RLS.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required');
  }
  return createBrowserClient(url, key);
}
