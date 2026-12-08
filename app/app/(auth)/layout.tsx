import Link from 'next/link';
import { ArrowUpRight, Check, Ghost } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial panel — hidden on small screens so the form owns the viewport. */}
      <aside className="relative hidden overflow-hidden border-r border-border/70 bg-primary text-primary-foreground lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 grid-lines-dark opacity-70"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-24 bottom-0 h-[420px] w-[420px] rounded-full bg-accent-strong/20 blur-3xl"
          aria-hidden
        />

        <div className="relative flex flex-1 flex-col p-10 xl:p-12">
          <Link href="/" className="inline-flex w-fit items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-foreground">
              <Ghost className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-medium tracking-tight">
              GhostApply
              <span className="ml-1 font-mono text-[10px] text-primary-foreground/70">2027</span>
            </span>
          </Link>

          <div className="my-auto max-w-md py-16">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-foreground/65">
              Your own pipeline
            </p>
            <h2 className="mt-5 text-balance font-display text-[clamp(2.6rem,4.4vw,3.9rem)] leading-[0.94] tracking-tightest">
              Apply to fewer jobs.
              <span className="block italic text-primary-foreground/55">Get more replies.</span>
            </h2>
            <p className="mt-6 max-w-sm text-[13.5px] leading-relaxed text-primary-foreground/60">
              Everything runs in your own free Supabase project. Your resume, your credentials and
              your inbox stay yours — the worker never phones home.
            </p>

            <ul className="mt-10 space-y-3">
              {[
                'Six free job boards, deduped',
                'Match scores with reasons attached',
                'Human approval before anything sends',
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 text-[13px] text-primary-foreground/75"
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5">
                    <Check className="h-3 w-3 text-accent" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex items-center justify-between gap-4 border-t border-white/10 pt-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary-foreground/65">
              Self-hosted · $0 / month
            </p>
            <a
              href="https://github.com/ajaybe-ops/ghostapply-2027"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-primary-foreground/65 transition-colors hover:text-primary-foreground"
            >
              Source <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </aside>

      <main id="main" tabIndex={-1} className="relative flex flex-col bg-background">
        <div className="flex h-16 items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-2.5 lg:invisible">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
              <Ghost className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-semibold tracking-tight">GhostApply 2027</span>
          </Link>
          <Link
            href="/"
            className="text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-16 sm:px-8">
          <div className="w-full max-w-[400px] animate-fade-up">{children}</div>
        </div>
      </main>
    </div>
  );
}
