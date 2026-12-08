<div align="center">

<img src="docs/screenshots/landing.png" alt="GhostApply 2027 landing page — warm paper background, editorial serif headline and a live pipeline card with scored matches" width="100%">

<h1>GhostApply 2027</h1>

<p><strong>Your job search, on autopilot. Without the black box.</strong></p>

<p>A self-hosted, <strong>$0/month</strong> job-search pipeline.<br>
Discover → Score → Tailor → Apply → Track → Learn.</p>

<p>
  <a href="https://github.com/ajaybe-ops/ghostapply-2027/actions/workflows/ci.yml"><img src="https://github.com/ajaybe-ops/ghostapply-2027/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1f2937" alt="MIT licence"></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-14.2-000000?logo=nextdotjs&logoColor=white" alt="Next.js 14.2"></a>
  <a href="https://fastapi.tiangolo.com"><img src="https://img.shields.io/badge/FastAPI-Python%203.12-009688?logo=fastapi&logoColor=white" alt="FastAPI on Python 3.12"></a>
  <a href="https://supabase.com"><img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20pgvector-3ecf8e?logo=supabase&logoColor=white" alt="Supabase Postgres with pgvector"></a>
  <a href="docs/COSTS.md"><img src="https://img.shields.io/badge/running%20cost-%240%2Fmonth-c8f26a" alt="Running cost $0 per month"></a>
  <a href="#quality-gates"><img src="https://img.shields.io/badge/Lighthouse-100%20%C2%B7%20100%20%C2%B7%20100-c8f26a" alt="Lighthouse 100 across accessibility, best practices and SEO"></a>
</p>

<p>
  <a href="https://ghostapply-2027.vercel.app"><b>Live frontend</b></a> &nbsp;·&nbsp;
  <a href="#deploy-for-free"><b>Deploy</b></a> &nbsp;·&nbsp;
  <a href="#architecture"><b>Architecture</b></a> &nbsp;·&nbsp;
  <a href="#security-model"><b>Security</b></a> &nbsp;·&nbsp;
  <a href="docs/DEPLOY.md"><b>Docs</b></a>
</p>

</div>

---

> **Live status.** Landing, authentication, onboarding and local resume extraction are running at
> **<https://ghostapply-2027.vercel.app>**. The Python worker — scraping, embeddings, generation,
> submission, IMAP and learning — deploys from the root [`render.yaml`](render.yaml) with one click.
> `GET /api/health` always reports exactly what a deployment is missing.

> **The thesis.** Job-search automation should not be a subscription, a black box, or a spam cannon.
> Every board, model and mailbox here sits on a permanent free tier, every database row is yours,
> and nothing is submitted without a human saying yes.

<details>
<summary><strong>More screenshots</strong> — dashboard, application board, sign-in, dark landing</summary>
<br>
<p align="center">
  <a href="docs/screenshots/dashboard.png"><img src="docs/screenshots/dashboard.png" alt="Dashboard with weekly application chart, top matches and recent applications" width="100%"></a>
</p>
<p align="center">
  <a href="docs/screenshots/applications.png"><img src="docs/screenshots/applications.png" alt="Application board with draft, needs review, applied and viewed columns" width="49%"></a>
  <a href="docs/screenshots/login.png"><img src="docs/screenshots/login.png" alt="Split-screen sign-in page with editorial dark panel" width="49%"></a>
</p>
<p align="center">
  <a href="docs/screenshots/landing-dark.png"><img src="docs/screenshots/landing-dark.png" alt="Landing page in dark theme" width="100%"></a>
</p>
<p align="center"><sub>Seeded demo data. The interface ships in light and dark themes.</sub></p>
</details>

---

## Table of contents

1. [Why GhostApply](#why-ghostapply)
2. [At a glance](#at-a-glance)
3. [The pipeline](#the-pipeline)
4. [Architecture](#architecture)
5. [Security model](#security-model)
6. [Quality gates](#quality-gates)
7. [Zero-cost stack](#zero-cost-stack)
8. [Quick start](#quick-start)
9. [Deploy for free](#deploy-for-free)
10. [API surface](#api-surface)
11. [Data model](#data-model)
12. [Failure behaviour](#failure-behaviour)
13. [Design system](#design-system)
14. [Repository layout](#repository-layout)
15. [Commands](#commands)
16. [Troubleshooting](#troubleshooting)
17. [FAQ](#faq)
18. [Roadmap](#roadmap)
19. [Contributing](#contributing)
20. [License](#license)

---

## Why GhostApply

Most "AI job apply" tools are the same trade: you hand over your resume and your credentials, a
black box fires applications in your name, and you pay monthly for the privilege of not knowing
what it said. GhostApply is the opposite arrangement.

| Principle                      | What it means here                                                                                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **You own the infrastructure** | Your Supabase project, your Render worker, your Vercel deployment, your keys. Nothing routes through a GhostApply server.                                   |
| **Automation asks first**      | Human approval is the default. Dry-run is the default. Tier C is off by default.                                                                            |
| **Facts or nothing**           | Letters are generated from parsed resume facts under hard constraints; unsafe output is replaced by a deterministic template.                               |
| **Permanent free tiers only**  | Every provider was chosen because its free plan does not expire. No trials, no credits, no card on file.                                                    |
| **Boring where it matters**    | Postgres + RLS instead of a bespoke vector service. HMAC instead of a second identity system. Deterministic fallbacks instead of a single point of failure. |

The result is a pipeline you can read end to end in an afternoon: six scrapers, a scoring loop, a
generation prompt, three submission tiers, an IMAP tracker and a learning pass — all in one repo.

---

## At a glance

| Layer            | Technology                                                                               | Runs on                 | Free allowance                     |
| ---------------- | ---------------------------------------------------------------------------------------- | ----------------------- | ---------------------------------- |
| **Interface**    | Next.js 14 App Router · React 18 · TypeScript strict · Tailwind · Radix-style primitives | Vercel Hobby            | 100 GB bandwidth, 100 GB-h compute |
| **API**          | 14 route handlers · Zod validation · HMAC worker client · security headers               | Vercel Functions        | 60 s functions                     |
| **Worker**       | FastAPI · Playwright Chromium · provider router · AES-256-GCM                            | Render free web service | 750 instance-hours/month           |
| **Data**         | Supabase Postgres · pgvector (HNSW, cosine) · Auth · private Storage                     | Supabase free           | 500 MB DB, 1 GB files              |
| **Intelligence** | Gemini 2.0 Flash → Groq Llama 3.3 70B → local Ollama                                     | provider free tiers     | ~15 RPM, 1M tokens/day             |
| **Email**        | Resend → Gmail SMTP, IMAP reply sync                                                     | free tiers              | 100 emails/day                     |
| **Automation**   | GitHub Actions: scrape every 6 h · digest 08:00 UTC · keep-alive                         | Actions                 | ∞ public, 2,000 min private        |
| **Money**        |                                                                                          |                         | **$0 / month**                     |

Ten tables, sixteen row-level security policies, a `SECURITY DEFINER` daily-cap function, ten
user-facing screens, and sixty-seven unit tests across TypeScript and Python.

---

## The pipeline

| Stage        | Implementation                                                                                                                  | Default safety         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Discover** | Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy and We Work Remotely RSS. Robots-aware, 2–4.5 s jittered delay, FNV-1a dedupe. | Read-only HTTP GETs    |
| **Score**    | 768-d embeddings + cosine similarity, then an LLM second pass on the top candidates. Threshold 70/100.                          | Semantic-only fallback |
| **Tailor**   | Cover letter and summary generated from parsed resume facts; markdown stripped, word limits enforced, `is_safe()` gate.         | Deterministic template |
| **Apply**    | Tier A: ATS HTTP · Tier B: email · Tier C: Playwright autofill. Daily cap, dry-run and approval gates.                          | Human approval         |
| **Track**    | IMAP classification → Viewed / Interview / Rejected. Every transition writes an audit event with tier, message and screenshot.  | Durable event log      |
| **Learn**    | Interview and rejection patterns aggregate into `learning_insights`, injected into the next scoring prompt.                     | Advisory only          |

```mermaid
flowchart LR
  A[Six free boards] --> B[Normalise + FNV-1a dedupe]
  B --> C[Embed resume and jobs]
  C --> D[Cosine similarity + LLM second pass]
  D --> E[Generate from resume facts]
  E --> F{Human approves?}
  F -- no --> G[Edited or dropped]
  F -- yes --> H{Tier A / B / C}
  H --> I[Submit]
  I --> J[IMAP reply sync]
  J --> K[learning_insights]
  K --> D
```

The loop is the point: interviews and rejections change what the scorer values next week. Nothing
is retrained silently — the insight is visible in Postgres and can be deleted.

---

## Architecture

Three runtimes, one database, one shared type contract.

```mermaid
flowchart LR
  subgraph GitHub["GitHub Actions (free)"]
    S1[scrape.yml<br/>every 6 h]
    S2[digest.yml<br/>08:00 UTC]
    S3[keep-alive.yml<br/>every 3 days]
  end

  subgraph Vercel["Vercel Hobby (free)"]
    UI[Next.js 14 dashboard]
    API[Route handlers<br/>HMAC-signed]
  end

  subgraph Render["Render free web service"]
    W[FastAPI worker<br/>Playwright + AI router]
  end

  subgraph Supabase["Supabase free"]
    DB[(Postgres + pgvector)]
    AU[Auth · PKCE cookies]
    ST[Private storage<br/>resumes + packets]
  end

  S1 --> W
  S2 --> W
  S3 --> DB
  UI --> AU
  UI --> DB
  API -->|HMAC| W
  W --> DB
  W --> ST
  W --> AI[Gemini → Groq → Ollama]
  W --> MAIL[Resend / SMTP + IMAP]
  W --> ATS[Greenhouse · Lever · Workable]
```

**Responsibilities**

| Layer        | Owns                                                                                         | Never does                                                       |
| ------------ | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Next.js**  | UI, session cookies, upload text extraction, interactive API routes, cron entrypoints        | Put a service key in the browser, call the worker without HMAC   |
| **Worker**   | Scraping, embeddings, LLM calls, PDF rendering, ATS/email/browser submission, IMAP, learning | Trust an unsigned request, serve the browser directly            |
| **Supabase** | Source of truth, RLS, storage, auth                                                          | Business logic beyond `applications_today()` and triggers        |
| **Actions**  | Cron orchestration, keep-alive, HMAC client                                                  | Hold model keys or read resume content beyond the signed payload |

**Trust boundaries**

- The browser talks only to Next.js and Supabase; every table is guarded by RLS.
- The worker is never exposed to the browser. Every `/v1/*` call carries an HMAC over the raw body,
  a ±300 s timestamp window and a constant-time comparison.
- Portal credentials are AES-256-GCM ciphertext before they reach Postgres; the key exists only in
  the worker environment.
- `/api/cron/*` requires `Authorization: Bearer $CRON_SECRET`.
- The public surface ships a strict CSP, HSTS, `nosniff`, `X-Frame-Options: DENY`, a permissions
  policy and no `X-Powered-By` banner.

**Engineering decisions**

| Decision                            | Why                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- |
| HMAC, not a second auth system      | The worker is server-to-server only. A shared secret, a timestamp and the raw bytes are enough.          |
| Postgres instead of a queue broker  | The workload is a few cron runs a day for one user. Rows plus `applications_today()` give idempotency.   |
| pgvector inside Supabase            | One database, one backup story, one set of policies. No extra vector service to secure or pay for.       |
| Deterministic fallbacks everywhere  | A rate-limited model degrades the output; it does not break onboarding, drafting or submission.          |
| Static brand assets and local fonts | Zero runtime requests to font CDNs, image CDNs or analytics. Only Supabase and the providers you enable. |

---

## Security model

| Asset                    | Threat                        | Mitigation                                                                     |
| ------------------------ | ----------------------------- | ------------------------------------------------------------------------------ |
| Resume and personal data | Leaked database               | RLS on every tenant table; service role only server-side; private storage      |
| Worker API               | Anyone calling `/v1/apply`    | HMAC over the raw body, ±300 s skew, constant-time compare                     |
| Cron routes              | Forged scrape or digest calls | `Authorization: Bearer $CRON_SECRET`                                           |
| Portal passwords         | Database dump                 | AES-256-GCM, key only in the worker environment                                |
| Session cookies          | XSS and CSRF                  | Supabase SSR cookies (`httpOnly`, `sameSite=lax`), no tokens in `localStorage` |
| Application content      | Invented experience           | Prompt constraints + `is_safe()` + deterministic, fact-only fallback           |
| Deletion                 | Leftover files and rows       | GDPR route removes storage objects, then deletes the auth user (cascade)       |

**Worker request, byte for byte**

```http
POST /v1/match HTTP/1.1
content-type: application/json
x-worker-timestamp: 1712345678
x-worker-signature: 9f2c…   # hex(hmac_sha256(secret, "1712345678." + raw_body))
```

The worker reads the raw body once and parses the same bytes, so there is no re-serialisation
mismatch. Replay protection is the timestamp window; the operations that matter are idempotent
(`applications_today()` cap, terminal statuses are never overwritten).

**Encrypted, and deliberately not**

- **Encrypted at rest by this app:** `credentials.secret_ciphertext` (AES-256-GCM, base64 32-byte key).
- **Encrypted in transit:** every Supabase, provider and ATS call. The worker URL must be HTTPS.
- **Not encrypted by this app:** resume text, letters and job descriptions — plain columns protected
  by RLS and the service boundary, with Supabase's volume encryption underneath. This is stated
  plainly in [docs/SECURITY.md](docs/SECURITY.md) rather than implied.

**Application safety**

- `HUMAN_APPROVAL_MODE=true`, `APPLY_DRY_RUN=true`, `TIER_C_ENABLED=false` on a fresh install.
- Tier C needs `confirm=true` **and** the flag **and** a non-dry-run instance.
- CAPTCHA markers abort. No CSRF extraction, no cookie replay, no login automation, ever.
- The daily cap is enforced in SQL, clamped by `MAX_APPLICATIONS_PER_DAY`, and every attempt writes
  an event including the reason for a `manual` outcome.

Full threat model and operational checklist: [docs/SECURITY.md](docs/SECURITY.md).

---

## Quality gates

Measured on the deployed build, not aspirational:

| Gate                    | Result                                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Lighthouse**          | **100 accessibility · 100 best practices · 100 SEO** on landing, login, signup, dashboard, matches, jobs, applications, settings and onboarding; landing/login/signup verified in both themes |
| **Console**             | 0 errors across every audited route                                                                                                                                                           |
| **Accessibility**       | WCAG AA contrast in both themes, sequential headings, visible focus, skip link, ≥40 px targets, reduced-motion support                                                                        |
| **Unit tests**          | 32 Vitest (shared logic, helpers, exhaustive redirect-bypass cases) + 35 pytest (worker)                                                                                                      |
| **Static analysis**     | `tsc --noEmit` strict across both workspaces, ESLint with Next core-web-vitals                                                                                                                |
| **Formatting**          | Prettier enforced repo-wide, `.prettierignore` for generated and binary assets                                                                                                                |
| **Build**               | Production Next.js build in CI with placeholder env vars; worker suite in a separate job                                                                                                      |
| **Security headers**    | CSP, HSTS 2 years, `nosniff`, `DENY`, referrer and permissions policies, no `X-Powered-By`                                                                                                    |
| **Asset delivery**      | Immutable one-year cache on `/_next/static`, Brotli compression, local WOFF2 fonts                                                                                                            |
| **Runtime performance** | TTFB ≈110 ms, CLS 0 and 87.6 kB shared First Load JS on the deployed landing page                                                                                                             |
| **CI**                  | Format, lint, typecheck, Vitest, production build and the pytest suite on every push and pull request                                                                                         |

Run the same gates locally:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:worker
```

---

## Zero-cost stack

Assumes one user, four scrapes a day, one digest and ≤30 applications a day.

| Service                               | Free tier                                                | Monthly cost   |
| ------------------------------------- | -------------------------------------------------------- | -------------- |
| Supabase (DB, auth, storage, vectors) | 500 MB · 1 GB files · 50k MAU · pauses after 7 days idle | **$0**         |
| Vercel Hobby (UI + route handlers)    | 100 GB bandwidth · 100 GB-h · 60 s functions             | **$0**         |
| Render (worker)                       | 750 instance-hours · sleeps after 15 min                 | **$0**         |
| GitHub Actions                        | Unlimited on public repos · 2,000 min/month private      | **$0**         |
| Google AI Studio (Gemini)             | ~15 RPM · 1M tokens/day                                  | **$0**         |
| Groq                                  | Rate-limited Llama 3.3 70B fallback                      | **$0**         |
| Ollama (optional)                     | Your CPU/GPU, nothing leaves the machine                 | **$0**         |
| Resend                                | 100 emails/day · 3,000/month                             | **$0**         |
| Gmail SMTP + IMAP                     | Personal account with an app password                    | **$0**         |
| Job boards                            | Public feeds, no key                                     | **$0**         |
| Domain                                | `*.vercel.app` and `*.onrender.com`                      | **$0**         |
| **Total**                             |                                                          | **$0 / month** |

What can break the $0: more than 500 MB of job descriptions (the scraper caps volume and prunes
rows older than 90 days), a custom domain registration, or opting into Render's $7/month instance
to remove cold starts. None are required. Details: [docs/COSTS.md](docs/COSTS.md).

---

## Quick start

### Prerequisites

- Node.js **22.13+** and pnpm **11** (`corepack enable`)
- Python **3.11+** (3.12 recommended)
- Supabase CLI (optional — you can paste SQL)
- Docker Desktop (optional — for the one-command stack)

### 1. Create the database

```bash
# Option A — hosted Supabase (free)
#   Create a project at https://supabase.com/dashboard
#   SQL Editor → paste supabase/migrations/0001_init.sql → Run
#   Optional: supabase/seed.sql for demo rows

# Option B — local Supabase
supabase start
supabase db reset        # applies migrations + seed
```

Copy the project URL, anon key and service-role key from **Project Settings → API**.

### 2. Configure the environment

```bash
pnpm setup:env
```

The script generates `WORKER_SHARED_SECRET`, `CRON_SECRET` and `CREDENTIALS_ENCRYPTION_KEY`, writes
`app/.env.local` and `worker/.env` (both gitignored), and prompts for the three Supabase values.
Re-run it any time to fill gaps.

Prefer manual setup? `cp .env.example app/.env.local && cp .env.example worker/.env`.

| Variable                        | Where  | Source                                                        |
| ------------------------------- | ------ | ------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | both   | Supabase → Settings → API                                     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | both   | same page                                                     |
| `SUPABASE_SERVICE_ROLE_KEY`     | both   | same page — server only, never public                         |
| `WORKER_SHARED_SECRET`          | both   | generated by `pnpm setup:env`                                 |
| `CRON_SECRET`                   | app    | generated by `pnpm setup:env`                                 |
| `CREDENTIALS_ENCRYPTION_KEY`    | worker | generated by `pnpm setup:env`                                 |
| `GEMINI_API_KEY`                | worker | [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| `RESEND_API_KEY`                | worker | [resend.com/api-keys](https://resend.com/api-keys)            |

No AI key? Leave it blank. Scoring falls back to lexical similarity and generation to a
deterministic, fact-only template. Nothing crashes because a free tier is exhausted.

### 3. Install and run

```bash
pnpm install

cd worker
python -m venv .venv
# Windows: .venv\Scripts\activate   macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
cd ..

pnpm dev          # Next.js :3000 + FastAPI :8001
```

`pnpm dev` starts both services, uses `worker/.venv` when present, refuses busy ports and stops both
on Ctrl+C. Health check: <http://localhost:3000/api/health>.

**Three ways to open it — no `localhost` required:**

| URL                                  | Command                | Reachable from                  |
| ------------------------------------ | ---------------------- | ------------------------------- |
| `http://ghostapply.local:3000`       | `pnpm domain:add` once | this machine                    |
| `http://192.168.x.x:3000`            | `pnpm dev` prints it   | phone or tablet on the same LAN |
| `https://<random>.trycloudflare.com` | `pnpm dev --tunnel`    | anywhere                        |

The tunnel is a Cloudflare quick tunnel: no account, no card, no install, gone when the process
stops. For a permanent domain use [docs/DEPLOY.md](docs/DEPLOY.md).

### 4. Use it

1. Open <http://localhost:3000> → **Create account** → confirm the Supabase email.
2. Upload a PDF or DOCX resume in onboarding.
3. Set target roles and a daily cap, finish onboarding.
4. Click **Score new jobs**. The first run embeds your resume and up to 300 jobs.
5. Open **Matches** → **Generate** → review in **Applications** → **Approve**.

Dry-run is on: approving shows exactly what _would_ be sent. Set `APPLY_DRY_RUN=false` in
`worker/.env` when you have inspected a full packet and mean it.

### Docker alternative

```bash
pnpm setup:env
docker compose up --build
```

---

## Deploy for free

<p align="center">
  <a href="https://render.com/deploy?repo=https://github.com/ajaybe-ops/ghostapply-2027"><img src="https://render.com/images/deploy-to-render-button.svg" alt="Deploy the worker to Render"></a>
</p>

**Worker — Render**

1. Click the button (or Render → **New → Blueprint** → this repo).
2. Render reads [`render.yaml`](render.yaml) and proposes `ghostapply-worker` — Docker, free,
   `virginia` to match Supabase `iad1`.
3. Fill the `sync: false` values: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `WORKER_SHARED_SECRET`, `CREDENTIALS_ENCRYPTION_KEY`, `APP_URL`, and whichever AI/email keys
   you use.
4. Copy the service URL and the generated secret into Vercel as `WORKER_BASE_URL` and
   `WORKER_SHARED_SECRET` (Production **and** Preview), then redeploy.

**Frontend — Vercel**

| Setting                    | Value                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root Directory             | `app`                                                                                                                                                                     |
| Include files outside root | **On**                                                                                                                                                                    |
| Install Command            | `pnpm -C .. install --frozen-lockfile`                                                                                                                                    |
| Build Command              | `pnpm run build`                                                                                                                                                          |
| Environment                | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_SHARED_SECRET`, `WORKER_BASE_URL`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL` |

**Supabase**

- Run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), create the private
  `resumes` bucket, and set **Authentication → URL Configuration** to your Vercel domain.
- Add `https://YOUR-APP.vercel.app/callback` to the redirect allow-list. Sign-in uses PKCE cookies.

**GitHub Actions**

Add `WORKER_BASE_URL`, `WORKER_SHARED_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` and optionally
`CRON_SECRET` as repository secrets so the scrape, digest and keep-alive workflows can run.

**After deploy**

`GET /api/health` returns `missing: []` when the frontend is fully configured, and flips
`worker.ok` to `true` once Render is up. Free Render instances sleep after 15 minutes, so the first
interactive call can take ~50 seconds. The scrape workflow pings `/health` first.

Full walkthrough, custom domains, Resend verification and rollback: [docs/DEPLOY.md](docs/DEPLOY.md).

---

## API surface

**Web route handlers** — 14 endpoints, same `{ ok, data }` / `{ ok, error, code }` envelope.

| Method | Route                           | Purpose                                                  | Auth                 |
| ------ | ------------------------------- | -------------------------------------------------------- | -------------------- |
| `GET`  | `/api/health`                   | Config, worker, AI and email status                      | public               |
| `POST` | `/api/resume/parse`             | PDF/DOCX → text → structured facts (worker or local)     | session              |
| `GET`  | `/api/jobs`                     | Filter, search and paginate the shared board             | session              |
| `POST` | `/api/match`                    | Run or refresh scoring for the signed-in user            | session              |
| `POST` | `/api/generate`                 | Draft letter + summary for a match                       | session              |
| `POST` | `/api/apply`                    | Preview or submit, gated by approval and the daily cap   | session              |
| `POST` | `/api/applications/[id]/status` | Manual status transition with audit event                | session              |
| `POST` | `/api/digest`                   | Send the daily digest through the worker                 | session              |
| `POST` | `/api/profile`                  | Update profile and matching preferences                  | session              |
| `GET`  | `/api/cron/scrape`              | Cron entrypoint for ingestion                            | `Bearer CRON_SECRET` |
| `GET`  | `/api/cron/digest`              | Cron entrypoint for the digest                           | `Bearer CRON_SECRET` |
| `POST` | `/api/webhooks/resend`          | Resend delivery events; fails closed without a signature | Svix signature       |
| `POST` | `/api/gdpr/delete`              | Erase storage, sign out, cascade-delete the user         | session              |
| `POST` | `/api/auth/signout`             | Clear the cookie session                                 | session              |

**Worker** — all routes HMAC-signed except `/health`.

```text
POST /v1/resume/parse   { text, filename }
POST /v1/scrape
POST /v1/match          { user_id, limit?, rescore? }
POST /v1/generate       { user_id, match_id }
POST /v1/apply          { application_id, confirm }
POST /v1/digest         { user_id? }
POST /v1/imap/sync      { user_id? }
POST /v1/learn          { user_id? }
POST /v1/autopilot      { match, digest, imap, learning }
GET  /health
```

---

## Data model

```mermaid
erDiagram
  profiles       ||--o{ resumes          : owns
  profiles       ||--o{ applications     : submits
  profiles       ||--o{ credentials      : stores
  profiles       ||--o{ learning_insights : learns
  profiles       ||--o{ digests          : receives
  resumes        ||--o{ matches          : "scored from"
  jobs           ||--o{ matches          : "candidate for"
  matches        ||--o{ applications     : "drafted from"
  applications   ||--o{ emails           : receives
  applications   ||--o{ events           : audited by
```

- `profiles.id` references `auth.users(id)` with `ON DELETE CASCADE`; deleting the auth user removes
  every dependent row. That cascade is what `/api/gdpr/delete` relies on.
- `jobs` are global and shared; `matches` are per user with `UNIQUE(user_id, job_id)`.
- `jobs.dedupe_hash` is `FNV-1a 64(company|title|location)`. The TypeScript and Python
  implementations are pinned to the same test constant so they can never drift.
- `jobs.embedding` and `resumes.embedding` are `vector(768)` with an HNSW cosine index.
- `applications_today(uuid)` is `SECURITY DEFINER`, which makes the daily cap race-free against two
  concurrent submissions.
- `application_stats` is the aggregate view behind the dashboard.

Exact DDL, indexes and sixteen RLS policies: [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

---

## Failure behaviour

Designed so the boring failure is a degraded result, not an outage.

| Failure                        | Behaviour                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------- |
| Every AI provider rate-limited | Lexical scoring and a deterministic, fact-only cover letter                   |
| Embedding provider down        | Matching returns zero scored jobs and logs; scraping is unaffected            |
| ATS returns 403 or CAPTCHA     | Tier C if enabled, otherwise `manual` with the reason recorded                |
| Resend quota exhausted         | Falls back to SMTP if configured, otherwise returns a clear failure           |
| Render cold start              | `/health` warm-up with retries; interactive calls surface a retryable message |
| Screenshot upload fails        | The application still proceeds; the event notes the missing screenshot        |
| Worker not deployed            | Resume parsing falls back to the local extractor; UI explains what to deploy  |

---

## Design system

The interface is a daily workspace, not a dashboard maximalist. Warm paper, near-black ink and a
single lime signal; Swiss grid discipline with a literary serif. The full contract lives in
[docs/DESIGN.md](docs/DESIGN.md).

- **Typography:** Instrument Serif for display, Geist Sans for UI, Geist Mono for labels and data.
  All local, all OFL, zero font CDN requests.
- **Colour:** HSL custom properties only. One accent per screen. Components never hard-code a hex.
- **Shape:** pill buttons, `rounded-xl` surfaces, hairline borders, soft low-contrast shadows.
- **Motion:** 200–500 ms ease-out, entry and state change only; `prefers-reduced-motion` disables it.
- **Accessibility:** WCAG AA in both themes, visible `focus-visible` rings, sequential headings,
  skip link, text-plus-colour status, ≥40 px targets.
- **Voice:** direct and specific. "Draft ready for review", never "AI magic".

---

## Repository layout

```text
ghostapply-2027/
├─ app/                     Next.js 14 App Router
│  ├─ app/(auth)/           login, signup, PKCE callback
│  ├─ app/(dashboard)/      overview, jobs, matches, applications, onboarding, settings
│  ├─ app/api/              14 route handlers (resume, jobs, match, generate, apply, cron, gdpr, webhooks)
│  ├─ components/           UI primitives, forms, charts, Kanban, onboarding
│  └─ lib/                  Supabase clients, HMAC worker client, fallback parser, utils
├─ worker/                  FastAPI + Playwright (Python 3.12)
│  ├─ app/scrapers/         Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy, RSS
│  ├─ app/ai/               provider router, scoring, resume parser, generator, embeddings
│  ├─ app/apply/            Tier A/B/C + approval dispatcher
│  ├─ app/services/         ingest, matching, generation, digest, IMAP, learning
│  └─ tests/                35 pytest unit tests
├─ packages/shared/         Types, Zod schemas, constants, FNV-1a hash shared by both runtimes
├─ supabase/                Migration (10 tables, RLS, pgvector, storage), seed, config
├─ .github/workflows/       ci, scrape, digest, keep-alive
├─ render.yaml              One-click Render Blueprint for the worker
├─ scripts/worker_call.py   Stdlib-only HMAC client used by Actions
├─ docker-compose.yml       Worker + web (+ optional Ollama) in one command
└─ docs/                    Architecture, security, design, costs, deploy, troubleshooting
```

---

## Commands

| Command                     | What it does                                                |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                  | Next.js + FastAPI together (uses `worker/.venv` if present) |
| `pnpm dev --tunnel`         | Same, plus a public `https://…trycloudflare.com` URL        |
| `pnpm tunnel`               | Public URL only, beside an existing `pnpm dev`              |
| `pnpm domain:add`           | Map `ghostapply.local` → `127.0.0.1` in the hosts file      |
| `pnpm domain:remove`        | Remove that hosts entry                                     |
| `pnpm dev:worker`           | FastAPI with reload on `:8001`                              |
| `pnpm typecheck`            | Strict TypeScript across both workspaces                    |
| `pnpm lint`                 | Next.js ESLint                                              |
| `pnpm format`               | Prettier across the repo                                    |
| `pnpm test`                 | Vitest — shared logic, helpers, redirect-bypass cases       |
| `pnpm test:worker`          | pytest (`worker/tests`)                                     |
| `pnpm build`                | Production Next.js build                                    |
| `pnpm db:reset`             | Reapply migrations + seed (local Supabase)                  |
| `pnpm db:push`              | Push migrations to the linked hosted project                |
| `docker compose up --build` | Reproducible local stack                                    |

---

## Troubleshooting

| Symptom                                                 | Fix                                                                                                         |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Missing required environment variables` on worker boot | Fill `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_SHARED_SECRET`, `CREDENTIALS_ENCRYPTION_KEY`.     |
| `Worker error 401` from the dashboard                   | The shared secret differs between app and worker, or the server clock is more than 5 minutes off.           |
| Resume upload says "could not extract enough text"      | The PDF is a scan. Export a text PDF or upload DOCX.                                                        |
| Matches are empty                                       | Click **Score new jobs**; confirm a primary resume exists; check the AI key or accept the lexical fallback. |
| Tier A returns 403                                      | Expected on CSRF-protected portals. Enable Tier C or apply manually.                                        |
| Tier C says CAPTCHA                                     | Working as intended — CAPTCHAs are never bypassed.                                                          |
| No digest email                                         | `onboarding@resend.dev` only reaches your own account until a domain is verified. Use Gmail SMTP instead.   |
| Render cold start (~50 s)                               | The scrape workflow pings `/health`; interactive calls may need one retry.                                  |
| `localhost` does not resolve on another device          | Use the LAN URL `pnpm dev` prints, or `pnpm dev --tunnel`.                                                  |

More: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

---

## FAQ

<details>
<summary><strong>Does it mass-apply to hundreds of jobs?</strong></summary>
<br>
No, and that is deliberate. The daily cap, default dry-run and human approval exist because
automated spam is both unethical and ineffective. The product is designed to apply to fewer, better
roles.
</details>

<details>
<summary><strong>Is it actually free, or free until a trial ends?</strong></summary>
<br>
Actually free. Every provider was chosen for a permanent free tier: Supabase, Vercel Hobby, Render,
GitHub Actions, Gemini, Groq, Resend and Gmail. The full table and the things that could break it are
in <a href="docs/COSTS.md">docs/COSTS.md</a>.
</details>

<details>
<summary><strong>Can I keep everything local?</strong></summary>
<br>
Yes. Run Supabase locally, run the worker with Docker or <code>pnpm dev</code>, and set
<code>AI_PROVIDER_ORDER=ollama</code>. With Ollama, resume text never leaves your machine.
</details>

<details>
<summary><strong>What happens when the worker is asleep or rate-limited?</strong></summary>
<br>
The frontend still loads, onboarding still works through the local extractor, and scoring falls back
to lexical similarity. <code>/api/health</code> and the UI tell you which capability is missing
instead of showing a generic failure.
</details>

<details>
<summary><strong>Why are LinkedIn and Indeed unsupported?</strong></summary>
<br>
They have no public feed and prohibit automated access. The six supported sources are public and
robots-aware. Respecting those rules is a feature, not a gap.
</details>

<details>
<summary><strong>Can multiple people use one deployment?</strong></summary>
<br>
The schema and RLS are multi-user, but the economics and cron jobs are tuned for one person. For a
team, use separate deployments or raise the Supabase and Render tiers.
</details>

<details>
<summary><strong>Is this affiliated with any job board or ATS?</strong></summary>
<br>
No. It is an independent, self-hosted tool. You are responsible for complying with each board's
terms and your local law.
</details>

---

## Roadmap

Shipped is shipped; the rest is intent, not a promise.

- [x] Live Next.js frontend on Vercel with Supabase Auth, onboarding and GDPR delete
- [x] Conservative local resume parser so onboarding works without the worker
- [x] Lighthouse 100 across accessibility, best practices and SEO
- [x] One-click Render blueprint at the repository root
- [ ] Optional local embedding model with the documented 384-dimension migration
- [ ] More ATS adapters (Ashby, SmartRecruiters) behind the same Tier A interface
- [ ] Portable learning insights export
- [ ] Lighter worker image for faster Render cold starts

---

## Contributing

Issues and pull requests are welcome. This repo is opinionated about two things: **never fabricate
experience** and **never bypass a CAPTCHA or a board's terms**.

Before opening a PR:

```bash
pnpm install
pnpm format && pnpm lint && pnpm typecheck && pnpm test
pnpm test:worker
```

Please keep UI changes consistent with [docs/DESIGN.md](docs/DESIGN.md) and security changes
consistent with [docs/SECURITY.md](docs/SECURITY.md). If you find a vulnerability in your own
deployment, rotate the affected keys first, then patch.

---

## License

MIT — see [LICENSE](LICENSE). Use it on your own job search. Do not use it to spam employers, evade
rate limits, or misrepresent anyone's experience.

<div align="center">
<br>
<sub>If this repo saves you a weekend of applications, star it. It helps other engineers find a job-search tool they can actually read.</sub>
</div>
