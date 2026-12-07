import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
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

  const pending = applications.filter(
    (application) => application.status === 'draft' || application.status === 'pending_approval',
  ).length;
  const live = applications.filter((application) =>
    ['approved', 'submitted', 'viewed', 'interview'].includes(application.status),
  ).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">
            Board · {applications.length} total · {pending} to approve · {live} live
          </p>
          <h1 className="mt-2.5 font-display text-4xl leading-none tracking-tight sm:text-5xl">
            Keep the pen.
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">
            Approve drafts, move cards as replies arrive, and keep an audit trail of every change.
            Nothing sends until you say so.
          </p>
        </div>
        <Link
          href="/dashboard/matches"
          className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Find more matches <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      {applications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-14 text-center">
            <div className="flex -space-x-2">
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className="h-8 w-8 rounded-full border-2 border-card bg-muted"
                />
              ))}
            </div>
            <p className="mt-2 font-display text-2xl tracking-tight">Nothing on the board</p>
            <p className="max-w-md text-[13px] leading-relaxed text-muted-foreground">
              Generate an application from a match and it will land here as a draft, waiting for
              your approval.
            </p>
            <Link
              href="/dashboard/matches"
              className="mt-1 text-[12px] font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
            >
              Go to matches
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ApplicationsBoard initial={applications} />
      )}
    </div>
  );
}
