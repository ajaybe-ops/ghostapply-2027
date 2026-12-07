import { type NextRequest } from 'next/server';
import { generateRequestSchema, type GenerateResult } from '@ghostapply/shared';
import { fail, getSessionUser, ok } from '@/lib/api';
import { callWorker } from '@/lib/worker';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('Expected JSON body');
  }
  const parsed = generateRequestSchema.safeParse(body);
  if (!parsed.success) return fail('Invalid match id', 422);

  const { data: match } = await supabase
    .from('matches')
    .select('id')
    .eq('id', parsed.data.match_id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!match) return fail('Match not found', 404);

  try {
    const result = await callWorker<GenerateResult>('/v1/generate', {
      user_id: user.id,
      match_id: parsed.data.match_id,
    });
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Generation failed', 502);
  }
}
