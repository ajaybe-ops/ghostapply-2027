import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/dashboard/sidebar';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  let { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    const { data: created } = await supabase
      .from('profiles')
      .insert({ id: user.id, email: user.email ?? '' })
      .select('*')
      .single();
    profile = created;
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <Sidebar name={profile?.full_name ?? null} email={profile?.email ?? user.email ?? ''} />
      <div className="lg:pl-[260px]">
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl px-4 py-7 sm:px-6 lg:px-10 lg:py-10"
        >
          <div className="animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
}
