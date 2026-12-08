'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  BriefcaseBusiness,
  Ghost,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { initials } from '@ghostapply/shared';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/matches', label: 'Matches', icon: Sparkles },
  { href: '/dashboard/jobs', label: 'Job board', icon: BriefcaseBusiness },
  { href: '/dashboard/applications', label: 'Applications', icon: KanbanSquare },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

function isActive(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname.startsWith(href);
}

export function Sidebar({ name, email }: { name: string | null; email: string }) {
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await fetch('/api/auth/signout', { method: 'POST' });
    } finally {
      window.location.href = '/';
    }
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-border/70 bg-card/40 backdrop-blur-xl lg:flex">
        <div className="flex h-[68px] items-center border-b border-border/70 px-5">
          <Link href="/dashboard" className="group flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-rotate-6">
              <Ghost className="h-4 w-4" />
            </span>
            <span className="text-[14px] font-semibold tracking-tight">
              GhostApply
              <span className="ml-1.5 font-mono text-[10px] font-normal text-muted-foreground">
                2027
              </span>
            </span>
          </Link>
        </div>

        <nav className="flex flex-1 flex-col px-3 py-5">
          <p className="px-3 pb-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">
            Workspace
          </p>
          <div className="space-y-0.5">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-accent/60 text-accent-foreground'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  {active ? (
                    <span className="absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent-strong" />
                  ) : null}
                  <item.icon
                    className={cn(
                      'h-4 w-4',
                      active
                        ? 'text-accent-foreground'
                        : 'text-muted-foreground group-hover:text-foreground',
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div className="mt-auto rounded-xl border border-border/70 bg-background/60 p-3.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-emerald-500" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                Pipeline
              </p>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
              Scrapes every 6 hours. Dry run and approval gate are on.
            </p>
            <Link
              href="/dashboard/settings"
              className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
            >
              Review guardrails
            </Link>
          </div>
        </nav>

        <div className="border-t border-border/70 p-3">
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border/70 bg-background text-[11px] font-semibold">
              {initials(name, email)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-medium">{name ?? 'Your account'}</p>
              <p className="truncate text-[11px] text-muted-foreground">{email}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground"
              onClick={signOut}
              disabled={busy}
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile shell */}
      <div className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground">
              <Ghost className="h-3.5 w-3.5" />
            </span>
            <span className="text-[13px] font-semibold tracking-tight">GhostApply 2027</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={signOut}
            disabled={busy}
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
