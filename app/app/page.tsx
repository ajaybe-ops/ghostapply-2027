import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowUpRight,
  ArrowRight,
  BadgeCheck,
  Bot,
  BriefcaseBusiness,
  Check,
  CircleDot,
  Ghost,
  Mail,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';

export const metadata: Metadata = {
  title: 'GhostApply 2027 — your job search, on autopilot',
  description:
    'A zero-cost, self-hosted job pipeline. Scrape six free boards, score every role against your resume, draft honest applications and submit only what you approve.',
  // The app itself stays out of search results; the landing page is the shop window.
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
};

const SOURCES = ['Remotive', 'Remote OK', 'Arbeitnow', 'Himalayas', 'Jobicy', 'We Work Remotely'];

const FEATURES = [
  {
    icon: BriefcaseBusiness,
    title: 'Six boards, one queue',
    body: 'Remotive, Remote OK, Arbeitnow, Himalayas, Jobicy and We Work Remotely are normalised and deduped into a single feed that updates every six hours.',
    wide: true,
  },
  {
    icon: Sparkles,
    title: 'Scores you can argue with',
    body: 'pgvector cosine similarity narrows the field. A strict LLM pass then explains the score instead of inventing one.',
    wide: false,
  },
  {
    icon: Bot,
    title: 'Letters from facts',
    body: 'Generation is constrained to your parsed resume. No invented employers, metrics, degrees or dates. Ever.',
    wide: false,
  },
  {
    icon: Workflow,
    title: 'Three honest apply tiers',
    body: 'Direct ATS endpoints, plain email, and Playwright autofill. Tier C waits for a human click, and the default is a dry run.',
    wide: false,
  },
  {
    icon: Mail,
    title: 'Your inbox closes the loop',
    body: 'Optional IMAP sync moves an application from Applied to Viewed, Interview or Rejected when the reply lands.',
    wide: false,
  },
  {
    icon: ShieldCheck,
    title: 'Boring on purpose',
    body: 'Row-level security on every table, AES-256-GCM for portal credentials, HMAC between web and worker, and a one-click GDPR delete.',
    wide: true,
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Tell it once',
    body: 'Drop in a PDF or DOCX. The parser extracts roles, skills, dates and education, and you approve the facts before anything is written.',
    note: 'Resume → structured facts',
  },
  {
    n: '02',
    title: 'It reads the market',
    body: 'A scheduled worker scrapes politely, embeds each role, and keeps only the matches above your threshold — with the reasoning attached.',
    note: 'Six sources → one shortlist',
  },
  {
    n: '03',
    title: 'You hold the pen',
    body: 'Review a tailored letter, approve the good ones, discard the rest. Tier C submissions stay paused until you explicitly unlock them.',
    note: 'Shortlist → approved applications',
  },
];

const COSTS = [
  ['Next.js + Vercel Hobby', 'Hosting', '100 GB bandwidth / mo'],
  ['Supabase Free', 'Postgres + Auth + Storage', '500 MB DB, 1 GB files'],
  ['GitHub Actions', 'Cron + CI', '2,000 min / mo'],
  ['Gemini / Groq / Ollama', 'Scoring + drafting', 'Free tier → local fallback'],
  ['Resend / SMTP', 'Email applications', '100 emails / day'],
];

const SAFEGUARDS = [
  'Human approval is the default, not a setting you discover later.',
  'No CAPTCHA solving, no fake accounts, no invented experience.',
  'robots.txt honoured, one request every two seconds, jitter included.',
  'Your resume and credentials never leave your own Supabase project.',
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* ---------------------------------------------------------------- */}
      {/* Header                                                           */}
      {/* ---------------------------------------------------------------- */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-rotate-6">
              <Ghost className="h-4 w-4" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">
              GhostApply
              <span className="ml-1 font-mono text-[11px] font-normal text-muted-foreground">
                2027
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[13px] text-muted-foreground md:flex">
            <a href="#how" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#cost" className="transition-colors hover:text-foreground">
              The $0 stack
            </a>
            <a href="#safety" className="transition-colors hover:text-foreground">
              Safety
            </a>
          </nav>

          <div className="flex items-center gap-1.5">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/signup">
              <Button variant="accent" size="sm" className="gap-1.5">
                Get started <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {/* -------------------------------------------------------------- */}
        {/* Hero                                                           */}
        {/* -------------------------------------------------------------- */}
        <section className="relative">
          <div
            className="pointer-events-none absolute inset-0 grid-lines mask-fade-b opacity-60"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[820px] -translate-x-1/2 glow-lime"
            aria-hidden
          />

          <div className="container relative grid gap-16 pb-16 pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-12 lg:pb-24 lg:pt-24">
            <div>
              <div className="mb-7 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground backdrop-blur">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-accent-strong" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-strong" />
                  </span>
                  Open source · self-hosted
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  $0.00 / month
                </span>
              </div>

              <h1 className="text-balance font-display text-[clamp(2.9rem,7vw,5.4rem)] font-normal leading-[0.92] tracking-tightest">
                Your job search,
                <br />
                on autopilot.
                <span className="mt-2 block italic text-muted-foreground">
                  Without the black box.
                </span>
              </h1>

              <p className="mt-7 max-w-[30rem] text-pretty text-[17px] leading-relaxed text-muted-foreground">
                GhostApply reads the free job boards every six hours, scores each role against your
                actual resume, and drafts the application. You review. You approve. It sends.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/signup">
                  <Button size="lg" variant="accent" className="gap-2">
                    Start onboarding <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="#how">
                  <Button size="lg" variant="outline" className="gap-2">
                    See the pipeline <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>

              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-px overflow-hidden rounded-xl border border-border/80 bg-border/80">
                {[
                  ['6', 'free job sources'],
                  ['3', 'apply tiers'],
                  ['0', 'paid APIs'],
                ].map(([value, label]) => (
                  <div key={label} className="bg-background/80 px-4 py-3.5 backdrop-blur">
                    <dt className="font-display text-2xl leading-none">{value}</dt>
                    <dd className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* ---------------------------------------------------------- */}
            {/* Product mock                                               */}
            {/* ---------------------------------------------------------- */}
            <div className="relative lg:pl-2">
              <div className="absolute -right-6 -top-6 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground lg:block">
                fig. 01 — today
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-lift">
                <div className="flex items-center justify-between border-b border-border/70 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-border" />
                    <span className="h-2 w-2 rounded-full bg-border" />
                    <span className="h-2 w-2 rounded-full bg-border" />
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    queue · 09:41
                  </span>
                  <Badge tone="success" dot>
                    live
                  </Badge>
                </div>

                <div className="flex items-baseline justify-between px-5 pb-1 pt-5">
                  <p className="text-[13px] font-medium">Shortlist</p>
                  <p className="font-mono text-[11px] text-muted-foreground">3 of 128</p>
                </div>

                <ul className="divide-y divide-border/60 px-2 pb-2">
                  {[
                    { title: 'Senior Python Engineer', company: 'Acme', score: 94, mode: 'ATS' },
                    {
                      title: 'Backend Engineer, Platform',
                      company: 'Northwind',
                      score: 87,
                      mode: 'Email',
                    },
                    { title: 'AI Engineer (Remote)', company: 'Globex', score: 79, mode: 'Review' },
                  ].map((job, index) => (
                    <li
                      key={job.title}
                      className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/60"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border/70 bg-background font-mono text-[10px] text-muted-foreground">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium leading-tight">
                          {job.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {job.company} · Remote · {job.mode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="hidden h-1 w-12 overflow-hidden rounded-full bg-muted sm:block">
                          <div
                            className="h-full rounded-full bg-accent-strong"
                            style={{ width: `${job.score}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono text-[11px] tabular text-foreground">
                          {job.score}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-border/70 bg-muted/30 px-5 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium">Draft ready for review</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                        Senior Python Engineer · 412 words · every claim traced to your resume.
                      </p>
                    </div>
                    <span className="ml-auto hidden shrink-0 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground sm:block">
                      approve
                    </span>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -left-5 hidden items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 shadow-soft sm:flex">
                <BadgeCheck className="h-3.5 w-3.5 text-accent-strong" />
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  dry run by default
                </span>
              </div>
            </div>
          </div>

          {/* Source strip */}
          <div className="border-y border-border/70 bg-card/40">
            <div className="container flex flex-wrap items-center justify-center gap-x-8 gap-y-3 py-5">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                reading from
              </span>
              {SOURCES.map((source) => (
                <span key={source} className="text-[13px] font-medium text-muted-foreground">
                  {source}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* How it works                                                    */}
        {/* -------------------------------------------------------------- */}
        <section id="how" className="container scroll-mt-20 py-20 lg:py-28">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">The loop</p>
              <h2 className="mt-3 max-w-xl text-balance font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
                Three moves.
                <span className="italic text-muted-foreground"> Then it repeats.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              The dashboard is mostly a window. The work happens in a scheduled worker you own,
              against a database you own.
            </p>
          </div>

          <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/80 md:grid-cols-3">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="group relative bg-background p-7 transition-colors hover:bg-card lg:p-8"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] tracking-[0.16em] text-muted-foreground">
                    {step.n}
                  </span>
                  <CircleDot className="h-4 w-4 text-border transition-colors group-hover:text-accent-strong" />
                </div>
                <h3 className="mt-10 font-display text-2xl tracking-tight">{step.title}</h3>
                <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
                <p className="mt-6 border-t border-border/70 pt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {step.note}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Features                                                        */}
        {/* -------------------------------------------------------------- */}
        <section id="features" className="scroll-mt-20 border-y border-border/70 bg-muted/40">
          <div className="container py-20 lg:py-28">
            <div className="max-w-2xl">
              <p className="eyebrow">What is inside</p>
              <h2 className="mt-3 text-balance font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
                Serious plumbing,
                <span className="italic text-muted-foreground"> zero theatre.</span>
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Every part runs on a permanent free tier. Nothing here needs a credit card, a trial
                clock, or a growth-stage startup behind it.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className={[
                    'card-hover group flex flex-col rounded-2xl border border-border/80 bg-card p-6',
                    feature.wide ? 'md:col-span-2 lg:col-span-1' : '',
                  ].join(' ')}
                >
                  <span className="grid h-9 w-9 place-items-center rounded-lg border border-border/70 bg-background text-foreground transition-colors group-hover:border-accent-strong/40 group-hover:bg-accent/40">
                    <feature.icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-5 text-[15px] font-semibold tracking-tight">{feature.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                    {feature.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Cost table                                                      */}
        {/* -------------------------------------------------------------- */}
        <section id="cost" className="container scroll-mt-20 py-20 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <p className="eyebrow">The $0 stack</p>
              <h2 className="mt-3 text-balance font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
                Free isn&apos;t a trial.
                <span className="block italic text-muted-foreground">
                  It&apos;s the architecture.
                </span>
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
                Each provider was chosen for a permanent free tier, not a 14-day countdown. When an
                AI quota runs out, the router falls through to the next provider and finally to a
                local deterministic path.
              </p>

              <div className="mt-8 inline-flex items-baseline gap-3 rounded-2xl border border-border/80 bg-card px-6 py-4 shadow-soft">
                <span className="font-display text-5xl leading-none tracking-tight">$0</span>
                <span className="font-mono text-[10px] uppercase leading-tight tracking-[0.14em] text-muted-foreground">
                  per month
                  <br />
                  at normal volume
                </span>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border/80 bg-card">
              <div className="grid grid-cols-[1.2fr_1fr_auto] gap-4 border-b border-border/70 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:px-6">
                <span>Layer</span>
                <span className="hidden sm:block">Free tier includes</span>
                <span className="text-right">Cost</span>
              </div>
              <ul className="divide-y divide-border/60">
                {COSTS.map(([name, role, limit]) => (
                  <li
                    key={name}
                    className="grid grid-cols-[1.2fr_1fr_auto] items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/40 sm:px-6"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">{name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{role}</p>
                    </div>
                    <p className="hidden truncate font-mono text-[11px] text-muted-foreground sm:block">
                      {limit}
                    </p>
                    <span className="text-right font-mono text-[12px] tabular text-emerald-700 dark:text-emerald-400">
                      $0
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-4 border-t border-border/70 bg-muted/30 px-5 py-3.5 sm:px-6">
                <p className="text-[11px] text-muted-foreground">
                  Bring your own keys. No card on file.
                </p>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1 text-[12px] font-medium hover:underline"
                >
                  Start free <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Safety                                                          */}
        {/* -------------------------------------------------------------- */}
        <section
          id="safety"
          className="scroll-mt-20 border-y border-border/70 bg-primary text-primary-foreground"
        >
          <div className="container grid gap-12 py-20 lg:grid-cols-[1fr_0.9fr] lg:py-24">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary-foreground/70">
                Guardrails
              </p>
              <h2 className="mt-4 text-balance font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
                Automation should
                <span className="italic text-primary-foreground/60"> ask first.</span>
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-primary-foreground/70">
                Job applications carry your name. GhostApply is deliberately conservative: it
                prepares everything, then waits for you before anything leaves the building.
              </p>
              <Link href="/signup" className="mt-8 inline-block">
                <Button size="lg" variant="accent" className="gap-2">
                  Create your account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <ul className="grid content-start gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
              {SAFEGUARDS.map((item) => (
                <li key={item} className="flex items-start gap-3 bg-primary px-5 py-4">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                    <Check className="h-3 w-3" />
                  </span>
                  <span className="text-[13px] leading-relaxed text-primary-foreground/85">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Closing CTA                                                     */}
        {/* -------------------------------------------------------------- */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-50" aria-hidden />
          <div className="container relative py-20 text-center lg:py-28">
            <p className="eyebrow">Ready when you are</p>
            <h2 className="mx-auto mt-4 max-w-2xl text-balance font-display text-4xl leading-[1.02] tracking-tight sm:text-6xl">
              Upload a resume once.
              <span className="block italic text-muted-foreground">Let the cron do the rest.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
              Ten minutes of setup. A free Supabase project. No card, no seat, no sales call.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link href="/signup">
                <Button size="lg" variant="accent" className="gap-2">
                  Get started free <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a
                href="https://github.com/ajaybe-ops/ghostapply-2027"
                target="_blank"
                rel="noreferrer"
              >
                <Button size="lg" variant="outline" className="gap-2">
                  View the source <ArrowUpRight className="h-4 w-4" />
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="container flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground">
              <Ghost className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="text-[13px] font-medium">GhostApply 2027</p>
              <p className="text-[11px] text-muted-foreground">
                Self-hosted · open source · $0/month
              </p>
            </div>
          </div>
          <p className="max-w-sm text-[11px] leading-relaxed text-muted-foreground sm:text-right">
            No fabricated experience. No CAPTCHA bypassing. No paid APIs. Built to be boring in the
            parts that touch your career.
          </p>
        </div>
      </footer>
    </div>
  );
}
