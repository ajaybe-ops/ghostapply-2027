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
    <div className="flex gap-4 overflow-x-auto pb-4">
      {columns.map((column) => {
        const columnItems = items.filter((application) => {
          if (column.status === 'manual') return EXTRA.includes(application.status as never);
          return application.status === column.status;
        });
        return (
          <div key={column.status} className="w-72 shrink-0">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="text-sm font-semibold">{column.label}</h3>
              <Badge tone={column.tone === 'neutral' ? 'default' : column.tone}>
                {columnItems.length}
              </Badge>
            </div>
            <div className="space-y-2">
              {columnItems.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  Empty
                </p>
              ) : null}
              {columnItems.map((application) => {
                const score = scoreOf(application);
                const job = application.job;
                return (
                  <Card key={application.id}>
                    <CardContent className="space-y-3 p-3">
                      <div>
                        <p className="line-clamp-2 text-sm font-medium">
                          {job?.title ?? 'Unknown role'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {job?.company ?? '—'}
                          {job?.location ? ` · ${job.location}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={TONE[application.status] ?? 'default'}>
                          {application.status.replace('_', ' ')}
                        </Badge>
                        <Badge tone="outline">{TIER_LABELS[application.tier]}</Badge>
                        {score !== null ? <Badge tone="info">{Math.round(score)}%</Badge> : null}
                      </div>

                      <Select
                        aria-label="Application status"
                        value={application.status}
                        onChange={(event) =>
                          updateStatus(application.id, event.target.value as ApplicationStatus)
                        }
                        className="h-8 text-xs"
                      >
                        {ALL_APPLICATION_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status.replace('_', ' ')}
                          </option>
                        ))}
                      </Select>

                      <div className="flex flex-wrap gap-2">
                        {application.status === 'draft' ||
                        application.status === 'pending_approval' ? (
                          <Button
                            size="sm"
                            onClick={() => approve(application.id)}
                            disabled={busyId === application.id}
                          >
                            {busyId === application.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </Button>
                        ) : null}
                        {application.cover_letter ? (
                          <details className="w-full">
                            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                              View cover letter
                            </summary>
                            <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-2 text-xs leading-relaxed">
                              {application.cover_letter}
                            </p>
                          </details>
                        ) : null}
                        {job?.url ? (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            Original posting <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </div>
                      {application.error ? (
                        <p className="text-xs text-rose-600">{application.error}</p>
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
