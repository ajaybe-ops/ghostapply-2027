import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SettingsForm, IntegrationsCard } from '@/components/dashboard/settings-form';
import type { Profile } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/dashboard/settings');

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile) redirect('/dashboard/onboarding');

  const health = {
    ai: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      ollama: process.env.OLLAMA_ENABLED === 'true',
    },
    email: {
      resend: Boolean(process.env.RESEND_API_KEY),
      smtp: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
    },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Control what the pipeline looks for and what it is allowed to do.
        </p>
      </div>
      <SettingsForm profile={profile as Profile} />
      <IntegrationsCard health={health} />
    </div>
  );
}
