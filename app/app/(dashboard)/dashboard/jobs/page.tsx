import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ExternalLink, MapPin, Search, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatSalary, relativeTime, truncate } from '@/lib/utils';
import { JOB_SOURCES, type Job, type Match } from '@ghostapply/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Select,
} from '@/components/ui';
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
    .filter((job) => (Number.isFinite(minScore) && minScore > 0 ? (job.match?.score ?? -1) >= minScore : true));

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Job board</h1>
          <p className="text-sm text-muted-foreground">
            Every listing the cron pulled, deduped by company + title + location.
          </p>
        </div>
        <ScoreButton />
      </div>

      <Card>
        <CardContent className="p-4">
          <form className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_0.8fr_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input name="q" defaultValue={q} placeholder="Title or company" className="pl-9" />
            </div>
            <Select name="source" defaultValue={source} aria-label="Source">
              <option value="">All sources</option>
              {JOB_SOURCES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
            <Select name="remote" defaultValue={remote} aria-label="Remote">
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
            />
            <Button type="submit">Filter</Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error.message}
        </p>
      ) : null}

      <div className="space-y-3">
        {jobs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
              <Sparkles className="h-6 w-6 text-muted-foreground" />
              <p className="font-medium">No jobs match those filters</p>
              <p className="max-w-md text-sm text-muted-foreground">
                The scraper runs every six hours. Trigger a manual score run, or widen the filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          jobs.map((job) => {
            const salary = formatSalary(job.salary_min, job.salary_max, job.currency);
            return (
              <Card key={job.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-medium">{job.title}</h2>
                      {job.match ? (
                        <Badge tone={job.match.score >= 85 ? 'success' : 'info'}>
                          {Math.round(job.match.score)}% match
                        </Badge>
                      ) : (
                        <Badge tone="outline">Not scored</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {job.company}
                      {job.location ? (
                        <span className="inline-flex items-center gap-1">
                          {' '}
                          · <MapPin className="h-3 w-3" /> {job.location}
                        </span>
                      ) : null}
                      {salary ? ` · ${salary}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {truncate(job.description, 220)}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Badge tone="outline">{job.source}</Badge>
                      {(job.tags ?? []).slice(0, 4).map((tag) => (
                        <Badge key={tag} tone="default">
                          {tag}
                        </Badge>
                      ))}
                      <span className="text-xs text-muted-foreground">
                        {relativeTime(job.posted_at ?? job.created_at)}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {job.match ? <GenerateButton matchId={job.match.id} /> : null}
                    <a href={job.url} target="_blank" rel="noreferrer">
                      <Button variant="outline" size="sm">
                        Posting <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-2 text-sm">
          <span className="text-muted-foreground">
            Page {page} of {totalPages}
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
