import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  Ghost,
  Mail,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui';

const FEATURES = [
  {
    icon: BriefcaseBusiness,
    title: 'Six free job sources',
    body: 'Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy and We Work Remotely RSS — deduped into one board.',
  },
  {
    icon: Sparkles,
    title: 'Honest match scores',
    body: 'Local embedding similarity plus a strict LLM second pass. Only ≥70 matches enter the queue.',
  },
  {
    icon: Bot,
    title: 'Tailored, factual letters',
    body: 'Cover letters are constrained to your resume facts. No invented employers, metrics or degrees.',
  },
  {
    icon: Workflow,
    title: 'Three apply tiers',
    body: 'ATS endpoints, email applications, and Playwright autofill — capped at 30/day and approval-gated.',
  },
  {
    icon: Mail,
    title: 'Inbox-aware tracking',
    body: 'IMAP reply detection moves applications from Applied to Viewed, Interview or Rejected automatically.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    body: 'RLS on every row, AES-256-GCM for portal credentials, and a one-click GDPR delete.',
  },
];

const STEPS = [
  ['Upload once', 'PDF or DOCX → structured facts with a deterministic fallback.'],
  ['Discover daily', 'GitHub Actions scrapes every six hours, politely and with robots.txt on.'],
  ['Score & filter', 'Cosine similarity → LLM review → only strong matches surface.'],
  ['Tailor', 'Cover letter and summary generated from facts already in your resume.'],
  ['Apply', 'Tier A/B/C dispatch, dry-run by default, human approval before Tier C.'],
  ['Learn', 'Interviews and rejections feed patterns back into the next scoring run.'],
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Ghost className="h-4 w-4" />
            </span>
            GhostApply <span className="text-muted-foreground">2027</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button>
                Get started <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="container grid gap-10 py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-28">
          <div className="flex flex-col justify-center">
            <Badge tone="info" className="mb-5 w-fit">
              $0/month · open source · self-hosted
            </Badge>
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Your job search, on autopilot.
              <span className="block text-primary">Without the black box.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              GhostApply scrapes free job boards, scores every role against your resume, drafts
              honest application material, and submits only what you approve. Every provider has a
              permanent free tier.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup">
                <Button size="lg">
                  Start onboarding <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline">
                  I already have an account
                </Button>
              </Link>
            </div>
            <ul className="mt-8 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              {[
                'Human approval on by default',
                'No fabricated experience',
                'robots.txt respected',
                'Delete everything in one click',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {item}
                </li>
              ))}
            </ul>
          </div>

          <Card className="overflow-hidden">
            <div className="grid-bg border-b bg-muted/30 p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  live pipeline
                </span>
                <Badge tone="success">2 applied today</Badge>
              </div>
              <div className="mt-6 space-y-3">
                {[
                  ['Senior Python Engineer', 'Acme', 92],
                  ['Backend Engineer, Platform', 'Northwind', 84],
                  ['AI Engineer (Remote)', 'Globex', 78],
                ].map(([title, company, score]) => (
                  <div
                    key={String(title)}
                    className="flex items-center justify-between rounded-lg border bg-card p-3 shadow-sm"
                  >
                    <div>
                      <p className="text-sm font-medium">{title}</p>
                      <p className="text-xs text-muted-foreground">{company} · Remote</p>
                    </div>
                    <Badge tone={Number(score) >= 85 ? 'success' : 'info'}>{score}%</Badge>
                  </div>
                ))}
              </div>
            </div>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <BadgeCheck className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Facts only</p>
                  <p className="text-xs text-muted-foreground">
                    The generator is constrained to your parsed resume JSON. Deterministic fallback
                    if every AI provider is rate-limited.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-medium">Credentials never leave your project</p>
                  <p className="text-xs text-muted-foreground">
                    Supabase RLS, encrypted portal secrets, and a worker that is never exposed to the
                    browser.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="border-y bg-muted/30 py-16">
          <div className="container">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <Card key={feature.title}>
                  <CardHeader>
                    <feature.icon className="h-5 w-5 text-primary" />
                    <CardTitle>{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">{feature.body}</CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="container py-20">
          <h2 className="text-3xl font-semibold tracking-tight">How the pipeline runs</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            GitHub Actions wakes the worker, the worker does the heavy lifting, and the dashboard
            stays a read-mostly view of what happened.
          </p>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {STEPS.map(([title, body], index) => (
              <li key={title} className="rounded-xl border p-5">
                <span className="text-xs font-semibold text-primary">STEP {index + 1}</span>
                <h3 className="mt-1 font-medium">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t bg-primary py-16 text-primary-foreground">
          <div className="container flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Ready to stop copy-pasting?</h2>
              <p className="mt-2 text-primary-foreground/80">
                Upload a resume once. The cron does the rest.
              </p>
            </div>
            <Link href="/signup">
              <Button size="lg" variant="secondary">
                Create your account <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container flex flex-col justify-between gap-2 text-sm text-muted-foreground sm:flex-row">
          <p>GhostApply 2027 · self-hosted, $0/month</p>
          <p>No fabricated experience. No CAPTCHA bypassing. No paid APIs.</p>
        </div>
      </footer>
    </div>
  );
}
