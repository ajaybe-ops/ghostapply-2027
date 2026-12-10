import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Server client for Server Components and Route Handlers.
 *
 * `accessToken` is for native clients: an iOS/Android request has no cookie
 * jar, but it can present the Supabase access token from its keychain. When a
 * token is supplied it is attached to every PostgREST and Auth request, so
 * RLS still evaluates `auth.uid()` exactly as it does for the web app.
 *
 * Cookie writes can throw in a pure Server Component render; that is expected
 * and safe to swallow because middleware refreshes the session.
 */
export function createClient(accessToken?: string) {
  const cookieStore = cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required');
  }

  return createServerClient(url, key, {
    ...(accessToken
      ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } }
      : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — middleware already refreshed it.
        }
      },
    },
  });
}
