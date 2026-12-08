import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ExternalLink, MapPin, Search, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatSalary, relativeTime, truncate } from '@/lib/utils';
import { JOB_SOURCES, type Job, type Match } from '@ghostapply/shared';
import { Badge, Button, Card, CardContent, Input, Select } from '@/components/ui';
import { GenerateButton, ScoreButton } from '@/components/dashboard/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Job board' };

const PAGE_SIZE = 20;

export default async function JobsPage({
  searchParams,
}: {
  searchParams: { q?: string; source?: string; remote?: string; min_score?: string; page?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const q = searchParams.q?.trim() ?? '';
  const source = searchParams.source ?? '';
  const remote = searchParams.remote ?? '';
  const minScore = Number(searchParams.min_score ?? 0);
  const page = Math.max(1, Number(searchParams.page ?? 1));
  const offset = (page - 1) * PAGE_SIZE;

  let query = supabase.from('jobs').select('*, matches(*)', { count: 'exact' });
  if (q) query = query.or(`title.ilike.%${q}%,company.ilike.%${q}%`);
  if (source) query = query.eq('source', source);
  if (remote === 'true') query = query.eq('remote', true);
  query = query
    .order('posted_at', { ascending: false, nullsFirst: false })
    .range(offset, offset + PAGE_SIZE - 1);

  const { data, count, error } = await query;

  const jobs = ((data ?? []) as Array<Job & { matches?: Match[] }>)
    .map((job) => {
      const own = (job.matches ?? []).find((match) => match.user_id === user.id) ?? null;
      const { matches: _ignored, ...rest } = job;
      return { ...rest, match: own } as Job;
    })
    .filter((job) =>
      Number.isFinite(minScore) && minScore > 0 ? (job.match?.score ?? -1) >= minScore : true,
    );

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const filtered = Boolean(q || source || remote || minScore);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Job board · {count ?? 0} listings</p>
          <h1 className="mt-2.5 font-display text-4xl leading-none tracking-tight sm:text-5xl">
            The whole market.
          </h1>
          <p className="mt-3 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">
            Every listing the cron pulled, deduped by company, title and location. Filter it down,
            then let the scorer tell you what is worth opening.
          </p>
        </div>
        <ScoreButton />
      </header>

      <Card>
        <CardContent className="p-2">
          <form className="grid gap-2 md:grid-cols-[1.6fr_1fr_1fr_0.7fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Title or company"
                className="h-10 border-transparent bg-transparent pl-9 shadow-none"
              />
            </div>
            <Select
              name="source"
              defaultValue={source}
              aria-label="Source"
              className="h-10 border-transparent bg-transparent shadow-none"
            >
              <option value="">All sources</option>
              {JOB_SOURCES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            <Select
              name="remote"
              defaultValue={remote}
              aria-label="Remote"
              className="h-10 border-transparent bg-transparent shadow-none"
            >
              <option value="">Any location</option>
              <option value="true">Remote only</option>
            </Select>
            <Input
              name="min_score"
              type="number"
              min={0}
              max={100}
              defaultValue={minScore || ''}
              placeholder="Min score"
              className="h-10 border-transparent bg-transparent shadow-none"
            />
            <Button type="submit" variant="secondary" className="h-10">
              Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <p className="rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-4 text-[13px] text-rose-700 dark:text-rose-300">
          {error.message}
        </p>
      ) : null}

      {jobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-14 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full border border-border/70 bg-background">
              <Sparkles className="h-5 w-5 text-muted-foreground" />
            </span>
            <p className="mt-2 font-display text-2xl tracking-tight">
              {filtered ? 'Nothing matches those filters' : 'No listings yet'}
            </p>
            <p className="max-w-md text-[13px] leading-relaxed text-muted-foreground">
              The scraper runs every six hours. Trigger a manual score run, or widen the filters.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-soft">
          <div className="hidden grid-cols-[1fr_auto] items-center gap-4 border-b border-border/70 bg-muted/30 px-5 py-2.5 md:grid">
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              Listing
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              Actions
            </span>
          </div>

          <ul className="divide-y divide-border/60">
            {jobs.map((job) => {
              const salary = formatSalary(job.salary_min, job.salary_max, job.currency);
              return (
                <li key={job.id} className="group px-5 py-4 transition-colors hover:bg-muted/30">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[14px] font-semibold leading-snug tracking-tight">
                          {job.title}
                        </h2>
                        {job.match ? (
                          <Badge
                            tone={job.match.score >= 85 ? 'success' : 'info'}
                            className="tabular"
                          >
                            {Math.round(job.match.score)}%
                          </Badge>
                        ) : (
                          <Badge tone="outline">Not scored</Badge>
                        )}
                      </div>

                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted-foreground">
                        <span className="font-medium text-foreground/80">{job.company}</span>
                        {job.location ? (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-border">·</span>
                            <MapPin className="h-3 w-3" />
                            {job.location}
                          </span>
                        ) : null}
                        {salary ? (
                          <span>
                            <span className="text-border"> · </span>
                            {salary}
                          </span>
                        ) : null}
                        <span>
                          <span className="text-border"> · </span>
                          {relativeTime(job.posted_at ?? job.created_at)}
                        </span>
                      </p>

                      <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-muted-foreground/80">
                        {truncate(job.description, 220)}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone="outline">{job.source}</Badge>
                        {(job.tags ?? []).slice(0, 4).map((tag) => (
                          <Badge key={tag} tone="default">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 md:pl-4">
                      {job.match ? <GenerateButton matchId={job.match.id} /> : null}
                      <a href={job.url} target="_blank" rel="noreferrer">
                        <Button variant="outline" size="sm" className="gap-1.5">
                          Posting <ExternalLink className="h-3 w-3" />
                        </Button>
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-1 text-[12px]">
          <span className="font-mono text-[11px] text-muted-foreground">
            page {page} / {totalPages}
          </span>
          <div className="flex gap-2">
            <Link
              href={`/dashboard/jobs?${new URLSearchParams({ ...searchParams, page: String(Math.max(1, page - 1)) } as Record<string, string>).toString()}`}
            >
              <Button variant="outline" size="sm" disabled={page <= 1}>
                Previous
              </Button>
            </Link>
            <Link
              href={`/dashboard/jobs?${new URLSearchParams({ ...searchParams, page: String(Math.min(totalPages, page + 1)) } as Record<string, string>).toString()}`}
            >
              <Button variant="outline" size="sm" disabled={page >= totalPages}>
                Next
              </Button>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
