import { type NextRequest } from 'next/server';
import { jobQuerySchema } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  const parsed = jobQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Invalid query', 422);

  const { q, remote, source, min_score, limit, offset } = parsed.data;

  let query = supabase.from('jobs').select('*, matches(*)', { count: 'exact' });
  if (q) query = query.or(`title.ilike.%${q}%,company.ilike.%${q}%`);
  if (remote !== undefined) query = query.eq('remote', remote);
  if (source) query = query.eq('source', source);
  query = query.order('posted_at', { ascending: false, nullsFirst: false }).range(
    offset,
    offset + limit - 1,
  );

  const { data, error, count } = await query;
  if (error) return fail(error.message, 500);

  const rows = (data ?? []).map((job) => {
    const matches = (job.matches as Array<Record<string, unknown>> | null) ?? [];
    const match = matches.find((m) => m.user_id === user.id) ?? null;
    const { matches: _ignored, ...rest } = job;
    return { ...rest, match };
  });

  const filtered =
    min_score !== undefined
      ? rows.filter((job) => Number((job.match as { score?: number } | null)?.score ?? -1) >= min_score)
      : rows;

  return ok({ jobs: filtered, count: count ?? filtered.length });
}
