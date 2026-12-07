import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { relativeTime } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityChart, type WeekPoint } from '@/components/dashboard/charts';
import { GenerateButton, ScoreButton } from '@/components/dashboard/actions';
import type { Application, Match } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

const STATUS_TONE: Record<string, 'default' | 'success' | 'info' | 'warning' | 'danger'> = {
  interview: 'success',
  offer: 'success',
  rejected: 'danger',
  failed: 'danger',
  pending_approval: 'warning',
  draft: 'default',
};

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile?.onboarding_complete) redirect('/dashboard/onboarding');

  const [{ data: stats }, { count: matchCount }, { data: topMatches }, { data: recentApps }, { data: allApps }] =
    await Promise.all([
      supabase.from('application_stats').select('*').eq('user_id', user.id).maybeSingle(),
      supabase
        .from('matches')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('score', 70),
      supabase
        .from('matches')
        .select('*, jobs(*)')
        .eq('user_id', user.id)
        .gte('score', 70)
        .order('score', { ascending: false })
        .limit(4),
      supabase
        .from('applications')
        .select('*, jobs(*)')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(6),
      supabase
        .from('applications')
        .select('status, created_at, applied_at')
        .eq('user_id', user.id),
    ]);

  const applied = Number(stats?.applied ?? 0);
  const interviews = Number(stats?.interviews ?? 0);
  const responses = Number(stats?.viewed ?? 0);
  const responseRate = applied > 0 ? Math.round((responses / applied) * 100) : 0;
  const awaiting = Number(stats?.pending_approval ?? 0);

  const now = Date.now();
  const weeks: WeekPoint[] = Array.from({ length: 8 }, (_, index) => {
    const date = new Date(now - (7 - index) * 7 * 86_400_000);
    return {
      week: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      applications: 0,
      interviews: 0,
    };
  });
  for (const application of allApps ?? []) {
    const stamp = new Date(application.applied_at ?? application.created_at).getTime();
    const weeksAgo = Math.floor((now - stamp) / (7 * 86_400_000));
    if (weeksAgo < 0 || weeksAgo > 7) continue;
    const bucket = weeks[7 - weeksAgo];
    if (!bucket) continue;
    bucket.applications += 1;
    if (application.status === 'interview' || application.status === 'offer') {
      bucket.interviews += 1;
    }
  }

  const matches = (topMatches ?? []) as Array<Match & { jobs: Match['job'] }>;
  const applications = (recentApps ?? []) as Array<Application & { jobs: Application['job'] }>;
  const weekApplications = weeks.reduce((sum, week) => sum + week.applications, 0);
  const weekInterviews = weeks.reduce((sum, week) => sum + week.interviews, 0);
  const weeklyAverage = (weekApplications / weeks.length).toFixed(1);
  const firstName = profile.full_name?.split(' ')[0];
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="mt-2.5 font-display text-4xl leading-none tracking-tight sm:text-5xl">
            {firstName ? `Welcome back, ${firstName}.` : 'Welcome back.'}
          </h1>
          <p className="mt-3 text-[13.5px] text-muted-foreground">
            {awaiting > 0
              ? `${awaiting} application${awaiting === 1 ? '' : 's'} are waiting on your approval.`
              : 'The pipeline is quiet. Here is where things stand.'}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <ScoreButton />
          <Link href="/dashboard/matches">
            <Button variant="accent" className="gap-1.5">
              Review matches <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="New matches"
          value={matchCount ?? 0}
          hint="Scored 70% or higher"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Applications"
          value={applied}
          hint={`${awaiting} waiting for approval`}
          icon={<BriefcaseBusiness className="h-4 w-4" />}
        />
        <StatCard
          label="Interviews"
          value={interviews}
          hint={`${stats?.offers ?? 0} offer(s) on the table`}
          icon={<CalendarCheck2 className="h-4 w-4" />}
        />
        <StatCard
          label="Response rate"
          value={`${responseRate}%`}
          hint="Viewed or better ÷ applied"
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-4 pb-2">
            <div>
              <CardTitle>Applications per week</CardTitle>
              <p className="mt-1 text-[12px] text-muted-foreground">Last eight weeks of activity</p>
            </div>
            <div className="flex shrink-0 items-center gap-3 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#65a30d]" /> applied
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0d9488]" /> interview
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-3">
            <ActivityChart data={weeks} />
            <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border/70 bg-border/70">
              {[
                [weekApplications, 'applied · 8 weeks'],
                [weekInterviews, 'interviews'],
                [weeklyAverage, 'avg / week'],
              ].map(([value, label]) => (
                <div key={String(label)} className="bg-card px-3 py-2.5">
                  <p className="font-display text-lg leading-none tracking-tight">{value}</p>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Top matches</CardTitle>
            <Link
              href="/dashboard/matches"
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              View all <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {matches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center">
                <p className="text-[13px] font-medium">No matches yet</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Run the scorer once your resume is uploaded.
                </p>
              </div>
            ) : (
              matches.map((match) => (
                <div
                  key={match.id}
                  className="group rounded-xl border border-border/70 bg-background/50 p-3 transition-colors hover:border-border hover:bg-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium leading-tight">
                        {match.job?.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {match.job?.company}
                        {match.job?.location ? ` · ${match.job.location}` : ''}
                      </p>
                    </div>
                    <Badge tone={match.score >= 85 ? 'success' : 'info'} className="shrink-0 tabular">
                      {Math.round(match.score)}%
                    </Badge>
                  </div>
                  <div className="mt-2.5 flex justify-end">
                    <GenerateButton matchId={match.id} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent applications</CardTitle>
          <Link
            href="/dashboard/applications"
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Open board <ArrowUpRight className="h-3 w-3" />
          </Link>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-[13px] font-medium">Nothing drafted yet</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Generate an application from a match to start the board.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((application) => (
                  <TableRow key={application.id}>
                    <TableCell className="font-medium">
                      {application.jobs?.title ?? '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {application.jobs?.company ?? '—'}
                    </TableCell>
                    <TableCell>
                      <Badge tone={STATUS_TONE[application.status] ?? 'info'}>
                        {application.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-muted-foreground">
                      {relativeTime(application.updated_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
