import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, ExternalLink, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { relativeTime } from '@/lib/utils';
import { Badge, Button, Card, CardContent } from '@/components/ui';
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
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Shortlist · {matches.length} roles</p>
          <h1 className="mt-2.5 font-display text-4xl leading-none tracking-tight sm:text-5xl">
            Worth your time.
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">
            Only roles above the 70% threshold appear here. Each score combines embedding similarity
            with a strict LLM second pass.
          </p>
        </div>
        <ScoreButton label="Re-run scorer" />
      </header>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-14 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full border border-border/70 bg-background">
              <Sparkles className="h-5 w-5 text-muted-foreground" />
            </span>
            <p className="mt-2 font-display text-2xl tracking-tight">Nothing scored yet</p>
            <p className="max-w-md text-[13px] leading-relaxed text-muted-foreground">
              Run the scorer after the next scrape. The worker embeds your resume and each job, then
              asks the LLM to review the strongest candidates.
            </p>
            <Link href="/dashboard/jobs" className="mt-1">
              <Button variant="outline">Browse the job board</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {matches.map((match) => (
            <Card key={match.id} className="card-hover flex flex-col">
              <CardContent className="flex flex-1 flex-col p-5">
                <div className="flex items-start gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-border/70 bg-background">
                    <span className="font-display text-xl leading-none tracking-tight">
                      {Math.round(match.score)}
                    </span>
                    <span className="-mt-0.5 font-mono text-[8px] uppercase tracking-wider text-muted-foreground">
                      match
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[14px] font-semibold leading-snug tracking-tight">
                      {match.job?.title}
                    </h2>
                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                      {match.job?.company}
                      {match.job?.location ? ` · ${match.job.location}` : ''}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone="outline">{match.status.replace('_', ' ')}</Badge>
                      {match.job?.remote ? <Badge tone="info">Remote</Badge> : null}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {relativeTime(match.created_at)}
                      </span>
                    </div>
                  </div>
                </div>

                {match.rationale ? (
                  <blockquote className="mt-4 border-l-2 border-accent-strong/40 pl-3 text-[12.5px] leading-relaxed text-muted-foreground">
                    {match.rationale}
                  </blockquote>
                ) : (
                  <p className="mt-4 border-l-2 border-border pl-3 text-[12.5px] leading-relaxed text-muted-foreground">
                    Semantic score {Math.round(match.semantic_score)}% · no LLM note (provider
                    unavailable)
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-5">
                  <GenerateButton matchId={match.id} />
                  {match.job?.url ? (
                    <a href={match.job.url} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="outline" className="gap-1.5">
                        Posting <ExternalLink className="h-3 w-3" />
                      </Button>
                    </a>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card/50 px-4 py-3">
        <p className="text-[11px] text-muted-foreground">
          Scores are advisory. The posting is one click away — read it before you send anything.
        </p>
        <Link
          href="/dashboard/jobs"
          className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
        >
          Job board <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
