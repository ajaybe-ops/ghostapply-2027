/**
 * Build-time configuration flags.
 *
 * `NEXT_PUBLIC_*` values are inlined by Next.js, so this module is safe to
 * import from both Client and Server Components. An empty anon key or the
 * untouched `YOUR-PROJECT` placeholder means Supabase is not set up yet.
 */
export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && !url.includes('YOUR-PROJECT'));
}

/**
 * Fix-it message for the unconfigured state. Production visitors must not be
 * told to run local dev commands, so the wording follows the runtime.
 */
export function supabaseSetupMessage(): string {
  return process.env.NODE_ENV === 'production'
    ? 'This deployment has no Supabase URL or anon key yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel, then redeploy.'
    : 'Supabase is not configured yet. Run pnpm setup:env, then restart the dev server.';
}
