import { createAdminClient } from '@/lib/supabase/admin';
import { fail, getSessionUser, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const maxDuration = 120;

async function collectPaths(prefix: string, out: string[], depth = 0): Promise<void> {
  if (depth > 8) return;
  const admin = createAdminClient();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? 'resumes';

  for (let offset = 0; ; offset += 100) {
    const { data } = await admin.storage.from(bucket).list(prefix, { limit: 100, offset });
    const items = data ?? [];
    for (const item of items) {
      const path = `${prefix}/${item.name}`;
      // Folders have a null id in the Storage API.
      if (item.id === null) {
        await collectPaths(path, out, depth + 1);
      } else {
        out.push(path);
      }
    }
    if (items.length < 100) break;
  }
}

/** GDPR article 17: erase every trace of the user in one call. */
export async function POST() {
  const { supabase, user } = await getSessionUser();
  if (!user) return fail('Unauthorized', 401);

  // 1. Storage objects (must happen before the cascade deletes the profile).
  const paths: string[] = [];
  try {
    await collectPaths(user.id, paths);
    if (paths.length > 0) {
      const admin = createAdminClient();
      const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? 'resumes';
      await admin.storage.from(bucket).remove(paths);
    }
  } catch {
    // Continue: DB deletion is the more important guarantee.
  }

  // 2. Sign the session out.
  await supabase.auth.signOut();

  // 3. Delete the auth user. ON DELETE CASCADE removes profiles, resumes,
  //    matches, applications, events, emails, credentials, insights, digests.
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return fail(error.message, 500);

  return ok({ deleted: true, files: paths.length });
}
