import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { relativeTime } from '@/lib/utils';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityChart, type WeekPoint } from '@/components/dashboard/charts';
import { GenerateButton, ScoreButton } from '@/components/dashboard/actions';
import type { Application, Match } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back{profile.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-muted-foreground">
            Here is what the pipeline did while you were away.
          </p>
        </div>
        <div className="flex gap-2">
          <ScoreButton />
          <Link href="/dashboard/matches">
            <Button>
              Review matches <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="New matches"
          value={matchCount ?? 0}
          hint="Scored at 70% or higher"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Applications"
          value={applied}
          hint={`${stats?.pending_approval ?? 0} waiting for approval`}
          icon={<BriefcaseBusiness className="h-4 w-4" />}
        />
        <StatCard
          label="Interviews"
          value={interviews}
          hint={`${stats?.offers ?? 0} offer(s)`}
          icon={<CalendarCheck2 className="h-4 w-4" />}
        />
        <StatCard
          label="Response rate"
          value={`${responseRate}%`}
          hint="Viewed or better / applied"
          icon={<TrendingUp className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Applications per week</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityChart data={weeks} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Top matches</CardTitle>
            <Link href="/dashboard/matches" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {matches.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No matches yet. Run the scorer once your resume is uploaded.
              </p>
            ) : (
              matches.map((match) => (
                <div key={match.id} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{match.job?.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {match.job?.company}
                        {match.job?.location ? ` · ${match.job.location}` : ''}
                      </p>
                    </div>
                    <Badge tone={match.score >= 85 ? 'success' : 'info'}>
                      {Math.round(match.score)}%
                    </Badge>
                  </div>
                  <div className="mt-2 flex justify-end">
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
          <Link href="/dashboard/applications" className="text-xs text-primary hover:underline">
            Open board
          </Link>
        </CardHeader>
        <CardContent>
          {applications.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nothing drafted yet. Generate an application from a match.
            </p>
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
                    <TableCell className="font-medium">{application.jobs?.title ?? '—'}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {application.jobs?.company ?? '—'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={
                          application.status === 'rejected' || application.status === 'failed'
                            ? 'danger'
                            : application.status === 'interview' || application.status === 'offer'
                              ? 'success'
                              : 'info'
                        }
                      >
                        {application.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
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
