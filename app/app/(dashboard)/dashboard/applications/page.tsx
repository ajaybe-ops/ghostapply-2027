import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ApplicationsBoard } from '@/components/dashboard/applications-board';
import { Card, CardContent } from '@/components/ui';
import type { Application } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Applications' };

export default async function ApplicationsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data } = await supabase
    .from('applications')
    .select('*, jobs(*), matches(*)')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(300);

  const applications = ((data ?? []) as Array<Application & { jobs: Application['job']; matches: Application['match'] }>).map(
    (row) => {
      const { jobs, matches, ...rest } = row;
      return { ...rest, job: jobs, match: matches } as Application;
    },
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <p className="text-sm text-muted-foreground">
          Approve drafts, move cards as replies arrive, and keep an audit trail of every change.
        </p>
      </div>

      {applications.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-sm text-muted-foreground">
            No applications yet. Generate one from a match and it will appear as a draft.
          </CardContent>
        </Card>
      ) : (
        <ApplicationsBoard initial={applications} />
      )}
    </div>
  );
}
