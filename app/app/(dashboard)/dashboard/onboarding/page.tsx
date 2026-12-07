import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';
import { DEFAULT_PREFERENCES, type UserPreferences } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Onboarding' };

export default async function OnboardingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/dashboard/onboarding');

  const [{ data: profile }, { count: resumeCount }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('resumes')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),
  ]);

  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...((profile?.preferences as Partial<UserPreferences> | null) ?? {}),
  } as UserPreferences;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <OnboardingWizard
        initialName={profile?.full_name ?? null}
        initialPreferences={preferences}
        hasResume={Boolean(resumeCount && resumeCount > 0)}
      />
    </div>
  );
}
