import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ExternalLink, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { relativeTime } from '@/lib/utils';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';
import { GenerateButton, ScoreButton } from '@/components/dashboard/actions';
import type { Match } from '@ghostapply/shared';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Matches' };

export default async function MatchesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('preferences, onboarding_complete')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile?.onboarding_complete) redirect('/dashboard/onboarding');

  const { data } = await supabase
    .from('matches')
    .select('*, jobs(*)')
    .eq('user_id', user.id)
    .gte('score', 70)
    .order('score', { ascending: false })
    .limit(60);

  const matches = (data ?? []) as Array<Match & { jobs: Match['job'] }>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Matches</h1>
          <p className="text-sm text-muted-foreground">
            Only roles above the 70% threshold appear here. Scores combine embedding similarity with
            an LLM second pass.
          </p>
        </div>
        <ScoreButton label="Re-run scorer" />
      </div>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Sparkles className="h-6 w-6 text-muted-foreground" />
            <p className="font-medium">No scored matches yet</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Run the scorer after the next scrape. The worker embeds your resume and each job, then
              asks the LLM to review the strongest candidates.
            </p>
            <Link href="/dashboard/jobs">
              <Button variant="outline">Browse the job board</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {matches.map((match) => (
            <Card key={match.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{match.job?.title}</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {match.job?.company}
                      {match.job?.location ? ` · ${match.job.location}` : ''}
                    </p>
                  </div>
                  <Badge tone={match.score >= 85 ? 'success' : 'info'} className="shrink-0">
                    {Math.round(match.score)}% match
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {match.rationale ? (
                  <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                    {match.rationale}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Semantic score {Math.round(match.semantic_score)}% · no LLM note (provider
                    unavailable)
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="outline">{match.status}</Badge>
                    {match.job?.remote ? <Badge tone="info">Remote</Badge> : null}
                    <span className="text-xs text-muted-foreground">
                      {relativeTime(match.created_at)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <GenerateButton matchId={match.id} />
                    {match.job?.url ? (
                      <a href={match.job.url} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="h-3.5 w-3.5" /> Posting
                        </Button>
                      </a>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
