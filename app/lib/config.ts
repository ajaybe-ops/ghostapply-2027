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
