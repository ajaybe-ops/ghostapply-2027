'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  ALL_APPLICATION_STATUSES,
  APPLICATION_COLUMNS,
  TIER_LABELS,
  type Application,
  type ApplicationStatus,
} from '@ghostapply/shared';
import { Badge, Button, Card, CardContent, Select } from '@/components/ui';

const TONE: Record<string, 'default' | 'success' | 'info' | 'warning' | 'danger'> = {
  draft: 'default',
  pending_approval: 'warning',
  approved: 'info',
  submitted: 'info',
  viewed: 'info',
  interview: 'success',
  offer: 'success',
  rejected: 'danger',
  failed: 'danger',
  manual: 'warning',
  queued: 'default',
  withdrawn: 'default',
};

const DOT: Record<string, string> = {
  default: 'bg-muted-foreground/50',
  warning: 'bg-amber-500',
  info: 'bg-sky-500',
  success: 'bg-emerald-500',
  danger: 'bg-rose-500',
};

const EXTRA = ['queued', 'approved', 'manual', 'failed', 'withdrawn'] as const;

function scoreOf(application: Application): number | null {
  const score = (application.match as { score?: number } | undefined)?.score;
  return typeof score === 'number' ? score : null;
}

export function ApplicationsBoard({ initial }: { initial: Application[] }) {
  const router = useRouter();
  const [items, setItems] = useState<Application[]>(initial);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateStatus(id: string, status: ApplicationStatus) {
    const previous = items;
    setItems((current) => current.map((a) => (a.id === id ? { ...a, status } : a)));
    try {
      const response = await fetch(`/api/applications/${id}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Update failed');
      toast.success(`Moved to ${status.replace('_', ' ')}`);
      router.refresh();
    } catch (error) {
      setItems(previous);
      toast.error(error instanceof Error ? error.message : 'Update failed');
    }
  }

  async function approve(id: string) {
    setBusyId(id);
    try {
      const response = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ application_id: id, confirm: true }),
      });
      const payload = (await response.json()) as {
        ok: boolean;
        data?: { status: string; message: string };
        error?: string;
      };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Apply failed');
      toast.success(payload.data?.message ?? 'Submitted');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Apply failed');
    } finally {
      setBusyId(null);
    }
  }

  const columns = [
    ...APPLICATION_COLUMNS,
    { status: 'manual' as ApplicationStatus, label: 'Manual / failed', tone: 'danger' as const },
  ];

  return (
    <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-4">
      {columns.map((column) => {
        const columnItems = items.filter((application) => {
          if (column.status === 'manual') return EXTRA.includes(application.status as never);
          return application.status === column.status;
        });
        const tone = column.tone === 'neutral' ? 'default' : column.tone;
        return (
          <div
            key={column.status}
            className="w-[288px] shrink-0 rounded-xl border border-border/70 bg-muted/40 p-2"
          >
            <div className="mb-2 flex items-center justify-between px-1.5 py-1.5">
              <div className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${DOT[tone] ?? DOT.default}`} />
                <h3 className="text-[12px] font-semibold tracking-tight">{column.label}</h3>
              </div>
              <span className="font-mono text-[10px] tabular text-muted-foreground">
                {String(columnItems.length).padStart(2, '0')}
              </span>
            </div>

            <div className="space-y-2">
              {columnItems.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/80 py-6 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/60">
                  empty
                </p>
              ) : null}

              {columnItems.map((application) => {
                const score = scoreOf(application);
                const job = application.job;
                return (
                  <Card
                    key={application.id}
                    className="shadow-soft transition-shadow hover:shadow-lift"
                  >
                    <CardContent className="space-y-2.5 p-3.5">
                      <div>
                        <p className="line-clamp-2 text-[12.5px] font-medium leading-snug">
                          {job?.title ?? 'Unknown role'}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {job?.company ?? '—'}
                          {job?.location ? ` · ${job.location}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <Badge tone={TONE[application.status] ?? 'default'}>
                          {application.status.replace('_', ' ')}
                        </Badge>
                        <Badge tone="outline">{TIER_LABELS[application.tier]}</Badge>
                        {score !== null ? (
                          <Badge tone="info" className="tabular">
                            {Math.round(score)}%
                          </Badge>
                        ) : null}
                      </div>

                      <Select
                        aria-label="Application status"
                        value={application.status}
                        onChange={(event) =>
                          updateStatus(application.id, event.target.value as ApplicationStatus)
                        }
                        className="h-8 rounded-lg text-[11px]"
                      >
                        {ALL_APPLICATION_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status.replace('_', ' ')}
                          </option>
                        ))}
                      </Select>

                      <div className="flex flex-wrap items-center gap-2">
                        {application.status === 'draft' ||
                        application.status === 'pending_approval' ? (
                          <Button
                            size="sm"
                            variant="accent"
                            className="h-7 gap-1.5 px-3 text-[11px]"
                            onClick={() => approve(application.id)}
                            disabled={busyId === application.id}
                          >
                            {busyId === application.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Approve
                          </Button>
                        ) : null}

                        {job?.url ? (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground transition-colors hover:text-foreground"
                          >
                            Posting <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : null}
                      </div>

                      {application.cover_letter ? (
                        <details className="group w-full border-t border-border/60 pt-2">
                          <summary className="cursor-pointer list-none text-[10.5px] text-muted-foreground transition-colors hover:text-foreground">
                            View cover letter
                          </summary>
                          <p className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/70 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                            {application.cover_letter}
                          </p>
                        </details>
                      ) : null}

                      {application.error ? (
                        <p className="rounded-md bg-rose-500/10 px-2 py-1.5 text-[10.5px] text-rose-600 dark:text-rose-300">
                          {application.error}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
