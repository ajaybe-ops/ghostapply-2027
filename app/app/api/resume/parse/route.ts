import type { NextRequest } from 'next/server';
import type { ParsedResume } from '@ghostapply/shared';
import { callWorker } from '@/lib/worker';
import { heuristicParseResume } from '@/lib/resume-heuristic';
import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;

function safeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
}

async function extractText(buffer: Buffer, mime: string, filename: string): Promise<string> {
  const lower = filename.toLowerCase();
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
    const mod = await import('pdf-parse');
    const result = await mod.default(buffer);
    return result.text;
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }
  throw new Error('Only PDF and DOCX resumes are supported');
}

export async function POST(request: NextRequest) {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('Expected multipart/form-data with a `file` field');
  }

  const file = form.get('file');
  if (!(file instanceof File)) return fail('No file uploaded');
  if (file.size === 0) return fail('File is empty');
  if (file.size > MAX_BYTES) return fail('Resume must be smaller than 5 MB', 413);

  const buffer = Buffer.from(await file.arrayBuffer());
  let text: string;
  try {
    text = await extractText(buffer, file.type, file.name);
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Could not read the resume', 415);
  }

  if (text.trim().length < 50) {
    return fail('Could not extract enough text. Is this a scanned/image-only PDF?', 422);
  }

  let parsed: ParsedResume;
  let parser: 'worker' | 'local' = 'worker';
  try {
    const response = await callWorker<{ ok: boolean; parsed: ParsedResume }>('/v1/resume/parse', {
      text,
      filename: file.name,
    });
    parsed = response.parsed;
  } catch (error) {
    // A Vercel-only deployment has no Python worker. Fall back to conservative
    // local extraction so onboarding still completes; never invent experience.
    console.warn(
      `Resume worker unavailable (${error instanceof Error ? error.message : 'error'}); using local extraction`,
    );
    parsed = heuristicParseResume(text);
    parser = 'local';
  }

  const path = `${user.id}/original/${Date.now()}-${safeFilename(file.name)}`;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? 'resumes';
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, buffer, {
    contentType: file.type || 'application/pdf',
    upsert: true,
  });
  if (uploadError) return fail(`Upload failed: ${uploadError.message}`, 500);

  // Exactly one primary resume per user (enforced by a partial unique index).
  await supabase.from('resumes').update({ is_primary: false }).eq('user_id', user.id);
  const { data, error } = await supabase
    .from('resumes')
    .insert({
      user_id: user.id,
      filename: file.name.slice(0, 255),
      storage_path: path,
      mime_type: file.type || 'application/pdf',
      size_bytes: file.size,
      raw_text: text.slice(0, 200_000),
      parsed,
      is_primary: true,
    })
    .select('id')
    .single();

  if (error || !data) {
    // Do not leave an orphaned object behind when the row cannot be written.
    await supabase.storage
      .from(bucket)
      .remove([path])
      .catch(() => undefined);
    return fail(`Could not save resume: ${error?.message ?? 'unknown'}`, 500);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, headline')
    .eq('id', user.id)
    .maybeSingle();

  const patch: Record<string, string> = {};
  if (!profile?.full_name && parsed.name) patch.full_name = parsed.name;
  if (!profile?.headline && parsed.experience?.[0]?.title) {
    patch.headline = parsed.experience[0].title;
  }
  if (Object.keys(patch).length > 0) {
    await supabase.from('profiles').update(patch).eq('id', user.id);
  }

  return ok({ resume_id: data.id as string, parsed, parser });
}
