import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui';

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: ReactNode;
}) {
  return (
    <Card className="card-hover overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
            {label}
          </p>
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-border/70 bg-background text-muted-foreground">
            {icon}
          </span>
        </div>
        <p className="mt-6 font-display text-[2.4rem] leading-none tracking-tight">{value}</p>
        {hint ? (
          <p className="mt-2 truncate text-[11px] text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
