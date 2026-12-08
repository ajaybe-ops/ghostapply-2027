# GhostApply 2027

**A self-hosted job-search pipeline that runs for $0/month.**

[![CI](https://github.com/ajaybe-ops/ghostapply-2027/actions/workflows/ci.yml/badge.svg)](https://github.com/ajaybe-ops/ghostapply-2027/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-1f2937.svg)](LICENSE)
[![Next.js 14](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20pgvector-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![Cost](https://img.shields.io/badge/running%20cost-%240%2Fmonth-c8f26a)](docs/COSTS.md)

<p align="center">
  <a href="docs/screenshots/landing.png">
    <img src="docs/screenshots/landing.png" alt="GhostApply 2027 landing page — warm paper background, editorial serif headline, and a live pipeline card showing scored job matches" width="100%">
  </a>
</p>

**Live:** <https://ghostapply-2027.vercel.app> — landing, auth and onboarding run against a
free Supabase project provisioned through the Vercel Marketplace. `/api/health` reports what
this deployment is missing; today that is the Python worker (job scraping, matching and draft
generation). Onboarding still works without it through a conservative local parser.

To stand up your own copy, [Quick start](#quick-start--10-minutes) has the three values, or
provision Supabase in one command with the [deployment guide](docs/DEPLOY.md).

GhostApply scrapes six free job boards, scores every listing against your resume, drafts a
tailored cover letter using _only facts from your resume_, and submits applications through
three tiers — with human approval on by default. It tracks replies over IMAP and feeds
interview/rejection patterns back into the next scoring run.

<details>
<summary><strong>More screenshots</strong> — dashboard, application board, sign-in</summary>
<br>
<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard with weekly application chart, top matches and recent applications" width="100%">
</p>
<p align="center">
  <img src="docs/screenshots/applications.png" alt="Application board with draft, needs review, applied and viewed columns" width="49%">
  <img src="docs/screenshots/login.png" alt="Split-screen sign-in page" width="49%">
</p>
<p align="center"><sub>Screenshots use seeded demo data. The UI ships in light and dark themes.</sub></p>
</details>

> **Honest limits.** There is no magic "apply to 500 jobs" button. Tier A (direct ATS
> endpoints) breaks when a portal adds CSRF or CAPTCHA; Tier C (browser autofill) requires a
> human click and refuses to bypass CAPTCHAs. Everything that cannot be automated is queued as
> `manual` rather than faked. The app never invents experience, employers, degrees or metrics.

---

## Table of contents

1. [What it does](#what-it-does)
2. [Architecture](#architecture)
3. [Quick start — 10 minutes](#quick-start--10-minutes)
4. [Free API keys](#free-api-keys)
5. [How the pipeline works](#how-the-pipeline-works)
6. [Safety, ethics and legal](#safety-ethics-and-legal)
7. [Deploy for free](#deploy-for-free)
8. [Cost breakdown](#cost-breakdown)
9. [Repository layout](#repository-layout)
10. [Commands](#commands)
11. [Troubleshooting](#troubleshooting)
12. [License](#license)

---

## What it does

| Stage        | Implementation                                                                                                                   | Cost |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------- | ---- |
| **Discover** | Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy, We Work Remotely RSS. Robots.txt-aware, 2–4.5 s jittered delay, FNV-1a dedupe. | $0   |
| **Score**    | 768-d Gemini embeddings + cosine similarity, then an LLM second pass on the top candidates. Threshold 70/100.                    | $0   |
| **Tailor**   | Cover letter + summary generated from parsed resume facts. Deterministic fallback if every provider is rate-limited.             | $0   |
| **Apply**    | Tier A: ATS HTTP POST · Tier B: email · Tier C: Playwright autofill. Daily cap, dry-run and approval gates.                      | $0   |
| **Track**    | IMAP reply classification → Viewed / Interview / Rejected. Every transition writes an audit event.                               | $0   |
| **Learn**    | Aggregates interview and rejection patterns into `learning_insights`, fed into the next scoring prompt.                          | $0   |

Dashboard pages: overview with weekly chart, job board with filters, ranked matches,
drag-free Kanban of applications, onboarding wizard, settings + GDPR delete.

The interface ships light and dark themes, uses local fonts (no external requests at runtime),
and follows the token contract in [docs/DESIGN.md](docs/DESIGN.md).

---

## Architecture

```mermaid
flowchart LR
  subgraph GitHub["GitHub Actions (free)"]
    S1[scrape.yml<br/>every 6 h] --> W
    S2[digest.yml<br/>08:00 UTC] --> W
    S3[keep-alive.yml<br/>every 3 days] --> DB
  end

  subgraph Vercel["Vercel Hobby (free)"]
    UI[Next.js 14 dashboard]
    API[Route Handlers<br/>HMAC-signed]
  end

  subgraph Render["Render free web service"]
    W[FastAPI worker<br/>Playwright + AI router]
  end

  subgraph Supabase["Supabase free"]
    DB[(Postgres + pgvector)]
    AU[Auth]
    ST[Private storage<br/>resumes + PDFs]
  end

  UI --> AU
  UI --> DB
  API -->|HMAC| W
  W --> DB
  W --> ST
  W --> AI[Gemini → Groq → Ollama]
  W --> MAIL[Resend / SMTP + IMAP]
  W --> ATS[Greenhouse · Lever · Workable]
```

**Trust boundaries**

- The browser only talks to Next.js and Supabase (RLS on every table).
- The worker is never exposed to the browser; every `/v1/*` call is HMAC-signed with a ±300 s
  timestamp window and a constant-time comparison.
- Portal credentials are encrypted with AES-256-GCM before they reach Postgres.
- Cron endpoints require `Authorization: Bearer $CRON_SECRET`.

---

## Quick start — 10 minutes

### Prerequisites

- Node.js 22.13+ (pnpm 11 needs the built-in `node:sqlite`) and `pnpm` 11 (`corepack enable`)
- Python 3.11+ (3.12 recommended)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (optional if you paste SQL by hand)
- Docker Desktop (optional, for `docker compose up`)

### 1. Create the database

```bash
# Option A — hosted Supabase (free)
#   Create a project at https://supabase.com/dashboard
#   SQL Editor → paste supabase/migrations/0001_init.sql → Run
#   Optionally run supabase/seed.sql for demo rows.

# Option B — local Supabase
supabase start
supabase db reset          # applies migrations + seed
```

Copy the project URL, anon key and service-role key from **Project Settings → API**.

### 2. Configure the environment

```bash
pnpm setup:env
```

This generates `WORKER_SHARED_SECRET`, `CRON_SECRET` and `CREDENTIALS_ENCRYPTION_KEY`, then writes
`app/.env.local` and `worker/.env` (both are gitignored) and asks for your Supabase project URL,
anon key and service-role key. Re-run it any time to fill missing values.

Prefer to do it by hand? `cp .env.example app/.env.local && cp .env.example worker/.env`.

Minimum values to fill:

| Variable                        | Where  | How to get it                                                 |
| ------------------------------- | ------ | ------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | both   | Supabase → Settings → API                                     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | both   | same page                                                     |
| `SUPABASE_SERVICE_ROLE_KEY`     | both   | same page (server only!)                                      |
| `WORKER_SHARED_SECRET`          | both   | generated by `pnpm setup:env`                                 |
| `CRON_SECRET`                   | app    | generated by `pnpm setup:env`                                 |
| `CREDENTIALS_ENCRYPTION_KEY`    | worker | generated by `pnpm setup:env`                                 |
| `GEMINI_API_KEY`                | worker | [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| `RESEND_API_KEY`                | worker | [resend.com/api-keys](https://resend.com/api-keys)            |

No AI key? Leave it blank. Scoring falls back to lexical similarity and generation to a
deterministic template built from resume facts.

### 3. Install and run

```bash
pnpm install

# Python worker deps (one time)
cd worker
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
cd ..

# Next.js on :3000 + FastAPI on :8001
pnpm dev
```

`pnpm dev` starts both services, uses `worker/.venv` when present, refuses to start if either port
is busy, and stops both on Ctrl+C. Check <http://localhost:3000/api/health> if something is off.

**Three ways to open the app — no `localhost` required:**

| URL                                  | Command                            | Reachable from                 |
| ------------------------------------ | ---------------------------------- | ------------------------------ |
| `http://ghostapply.local:3000`       | `pnpm domain:add` (once)           | this machine                   |
| `http://192.168.x.x:3000`            | `pnpm dev` (printed automatically) | phone/tablet on the same Wi-Fi |
| `https://<random>.trycloudflare.com` | `pnpm dev --tunnel`                | anywhere on the internet       |

`pnpm domain:add` writes a single tagged line to your hosts file and prints the exact env values to
use; `pnpm domain:remove` undoes it. The tunnel needs no account, no card and no install step — it
is a Cloudflare quick tunnel that lives only while the command runs. For a permanent domain, follow
[docs/DEPLOY.md](docs/DEPLOY.md).

If `app/.env.local` is missing, the landing page still loads and the sign-in form explains what to
configure.

### 4. Use it

1. Open <http://localhost:3000> → **Create account** → confirm email (Supabase sends it).
2. Upload a PDF/DOCX resume in onboarding.
3. Set target roles and a daily cap, finish onboarding.
4. Click **Score new jobs** on the dashboard. The first run embeds your resume and up to 300 jobs.
5. Open **Matches** → **Generate** → review the draft in **Applications** → **Approve**.

Dry-run is on by default: approving shows exactly what _would_ be sent without sending it.
Set `APPLY_DRY_RUN=false` in `worker/.env` when you are ready for real submissions.

### Docker alternative

```bash
pnpm setup:env
docker compose up --build
```

---

## Free API keys

Every provider below has a permanent free tier and needs no credit card.

| Service                   | Free allowance                                 | Link                                        |
| ------------------------- | ---------------------------------------------- | ------------------------------------------- |
| Supabase                  | 500 MB DB · 1 GB storage · 50k MAU             | <https://supabase.com/dashboard>            |
| Vercel Hobby              | 100 GB bandwidth · 100 GB-h functions          | <https://vercel.com/signup>                 |
| Render                    | 750 instance-hours/month (sleeps after 15 min) | <https://render.com>                        |
| GitHub Actions            | 2,000 min/month private · unlimited public     | included with GitHub                        |
| Google AI Studio (Gemini) | ~15 RPM · 1M tokens/day                        | <https://aistudio.google.com/app/apikey>    |
| Groq                      | Free, rate-limited Llama 3.3 70B               | <https://console.groq.com/keys>             |
| Ollama                    | Fully local, unlimited                         | <https://ollama.com/download>               |
| Resend                    | 100 emails/day · 3,000/month                   | <https://resend.com/api-keys>               |
| Gmail SMTP/IMAP           | Free with an app password (2FA required)       | <https://myaccount.google.com/apppasswords> |

Job sources need **no keys**: Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy and the We Work
Remotely RSS feed are all public.

> Gemini's free tier may use prompts to improve Google products. If that matters, set
> `AI_PROVIDER_ORDER=groq,ollama` or run Ollama locally. Resume text is sent to whichever
> provider you enable — see [docs/SECURITY.md](docs/SECURITY.md).

---

## How the pipeline works

### 1. Ingestion

`worker/app/scrapers/*` fetch JSON/RSS, normalise to the `jobs` table and dedupe with
`FNV-1a 64(company|title|location)`. The same hash exists in
`packages/shared/src/utils.ts`, and both implementations are locked together by tests.

### 2. Matching

1. Embed the primary resume once (`text-embedding-004`, 768 dims).
2. Embed unscored jobs in batches of 16.
3. Cosine similarity → rescaled 0–100.
4. Top `LLM_SECOND_PASS_LIMIT` jobs get a strict JSON review (`score`, `rationale`).
   Final score = `0.65 × semantic + 0.35 × llm`.
5. Rows ≥ `MATCH_THRESHOLD` (70) surface in **Matches**.

If the LLM is unavailable, the semantic score is used alone and the rationale says so.

### 3. Generation

The prompt contains the parsed resume JSON and the job description, with hard instructions:
no new employers, no invented metrics, no placeholder brackets. Output is sanitised (markdown
stripped, word limits enforced) and validated; unsafe output is replaced by the deterministic
template. A PDF packet is rendered with Playwright's Chromium and stored privately.

### 4. Application tiers

| Tier             | When                                                  | Safety                                                                       |
| ---------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------- |
| **A — ATS HTTP** | Greenhouse / Lever / Workable URL, no email           | Honest about 401/403 → `manual`. No CSRF bypass.                             |
| **B — Email**    | `apply_email` present                                 | Cover letter in body, resume + packet attached. `DAILY_EMAIL_CAP` respected. |
| **C — Browser**  | Unsupported portal or A failed, `TIER_C_ENABLED=true` | Screenshot audit, CAPTCHA abort, submit only after `confirm=true`.           |

Daily cap: `min(profile.daily_limit, MAX_APPLICATIONS_PER_DAY)` using the
`applications_today()` SQL function. Every attempt increments `attempts` and writes an event.

### 5. Reply tracking & learning

IMAP sync classifies unseen messages (rejection / interview / viewed / receipt) and updates the
matching application. `run_learning` aggregates outcomes into `learning_insights`, which the
next scoring prompt includes as `learned_patterns`.

---

## Safety, ethics and legal

- **No fabricated experience.** Generation is constrained to parsed resume facts; the fallback
  template is deterministic and fact-only.
- **No CAPTCHA or bot-check bypassing.** If a portal presents one, the application is marked
  `manual` and handed back to you.
- **robots.txt is respected.** The scraper refuses disallowed paths and identifies itself in
  `SCRAPE_USER_AGENT`.
- **Polite rate limits.** 2–4.5 s jittered delay per host, 3 concurrent sources, no retry storms.
- **Human approval by default.** `HUMAN_APPROVAL_MODE=true`, `APPLY_DRY_RUN=true`,
  `TIER_C_ENABLED=false`.
- **LinkedIn/Indeed are intentionally unsupported.** They have no public feed and prohibit
  automated access.
- **You are responsible** for complying with each job board's terms and with local law. This is
  a personal productivity tool, not a bulk-spam machine. The daily cap exists for a reason.

Detailed threat model: [docs/SECURITY.md](docs/SECURITY.md).

---

## Deploy for free

Short version:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ajaybe-ops/ghostapply-2027)

1. **Supabase** → create project → run `supabase/migrations/0001_init.sql`.
2. **Render** → the button above (or New Blueprint → this repo) → fill worker secrets.
3. **Vercel** → import repo → root directory `app` → add env vars → deploy.
4. **GitHub Actions** → add repository secrets:

   | Secret                 | Value                                          |
   | ---------------------- | ---------------------------------------------- |
   | `WORKER_BASE_URL`      | `https://ghostapply-worker.onrender.com`       |
   | `WORKER_SHARED_SECRET` | same as Render                                 |
   | `SUPABASE_URL`         | project URL                                    |
   | `SUPABASE_ANON_KEY`    | anon key                                       |
   | `CRON_SECRET`          | only needed if you call the Vercel cron routes |

5. In Supabase **Authentication → URL Configuration**, set Site URL to your Vercel domain and
   add `https://YOUR-APP.vercel.app/callback` to redirect URLs.

Full walkthrough with screenshots-in-words, custom domains, Resend domain verification and
rollback steps: [docs/DEPLOY.md](docs/DEPLOY.md).

---

## Cost breakdown

Assumes one user, 4 scrapes/day, one daily digest, ≤30 applications/day.

| Item                                        | Free-tier limit                                           | Monthly cost   |
| ------------------------------------------- | --------------------------------------------------------- | -------------- |
| Supabase (DB, auth, storage, pgvector)      | 500 MB DB · 1 GB files · pauses after 7 days idle         | **$0**         |
| Vercel Hobby (dashboard + API routes)       | 100 GB bandwidth · 60 s functions                         | **$0**         |
| Render free web service (worker)            | 750 h/month · sleeps after 15 min                         | **$0**         |
| GitHub Actions (scrape, digest, keep-alive) | Unlimited on public · 2,000 min/month private (≈360 used) | **$0**         |
| Gemini API free tier                        | ~15 RPM · 1M tokens/day                                   | **$0**         |
| Groq free tier                              | rate-limited fallback                                     | **$0**         |
| Ollama (optional local fallback)            | your CPU/GPU                                              | **$0**         |
| Resend                                      | 100 emails/day · 3,000/month                              | **$0**         |
| Gmail SMTP/IMAP                             | personal account + app password                           | **$0**         |
| Job board APIs                              | public, no key                                            | **$0**         |
| Domain                                      | use `*.vercel.app` / `*.onrender.com`                     | **$0**         |
| **Total**                                   |                                                           | **$0 / month** |

What can break the $0:

- Exceeding 500 MB of job descriptions. The scraper caps per-source volume and prunes jobs
  older than 90 days (see `docs/COSTS.md` for the SQL).
- Verifying a custom domain is free, but registering one is not.
- Upgrading Render to avoid cold starts ($7/mo) is optional, never required.
- Gemini's free tier is rate-limited; heavy use fails over to Groq/Ollama rather than billing.

---

## Repository layout

```
ghostapply-2027/
├─ app/                     Next.js 14 App Router (dashboard, API routes, middleware)
│  ├─ app/(auth)/           login, signup, PKCE callback
│  ├─ app/(dashboard)/      dashboard, jobs, matches, applications, onboarding, settings
│  ├─ app/api/              resume, jobs, match, generate, apply, cron, gdpr, webhooks
│  ├─ components/           UI primitives, forms, charts, Kanban
│  └─ lib/                  Supabase clients, HMAC worker client, utils
├─ worker/                  FastAPI + Playwright (Python 3.12)
│  ├─ app/scrapers/         Remotive, RemoteOK, Arbeitnow, Himalayas, Jobicy, RSS
│  ├─ app/ai/               provider router, scoring, parser, generator
│  ├─ app/apply/            Tier A/B/C + approval dispatcher
│  ├─ app/services/         ingest, matching, generation, digest, IMAP, learning
│  └─ tests/                pytest unit suite
├─ packages/shared/         Types, Zod schemas, constants, FNV hash shared by both runtimes
├─ supabase/                Migration (tables, RLS, pgvector, storage), seed, config
├─ .github/workflows/       ci, scrape, digest, keep-alive
├─ render.yaml              Render Blueprint for the worker
├─ scripts/worker_call.py   Stdlib-only HMAC client used by Actions
└─ docker-compose.yml       Worker + web (+ optional Ollama) in one command
```

---

## Commands

| Command                     | What it does                                                |
| --------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                  | Next.js + FastAPI together (uses `worker/.venv` if present) |
| `pnpm dev --tunnel`         | Same, plus a public `https://…trycloudflare.com` URL        |
| `pnpm tunnel`               | Public URL only (run beside an existing `pnpm dev`)         |
| `pnpm domain:add`           | Map `ghostapply.local` → `127.0.0.1` in the hosts file      |
| `pnpm domain:remove`        | Remove that hosts entry again                               |
| `pnpm dev:worker`           | FastAPI with reload on :8001                                |
| `pnpm typecheck`            | Strict TypeScript across workspaces                         |
| `pnpm test`                 | Vitest (shared logic + UI helpers)                          |
| `pnpm test:worker`          | pytest (`worker/tests`)                                     |
| `pnpm build`                | Production Next.js build                                    |
| `pnpm db:reset`             | Reapply migrations + seed (local Supabase)                  |
| `pnpm db:push`              | Push migrations to the linked hosted project                |
| `docker compose up --build` | Reproducible local stack                                    |

Useful worker endpoints (all HMAC-signed except `/health`):

```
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

## Troubleshooting

| Symptom                                                 | Fix                                                                                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Missing required environment variables` on worker boot | Fill `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKER_SHARED_SECRET`, `CREDENTIALS_ENCRYPTION_KEY`.                                                                      |
| `Worker error 401` from the dashboard                   | `WORKER_SHARED_SECRET` differs between app and worker, or the server clock is >5 min off.                                                                                    |
| Resume upload says "could not extract text"             | The PDF is a scan. Export a text PDF or upload DOCX.                                                                                                                         |
| Matches are empty                                       | Click **Score new jobs**; check that a primary resume exists; check the AI key or accept lexical fallback.                                                                   |
| Tier A returns 403                                      | Expected on CSRF-protected portals. Enable Tier C or apply manually.                                                                                                         |
| Tier C says CAPTCHA                                     | Working as intended — we never bypass it.                                                                                                                                    |
| No digest email                                         | Resend's `onboarding@resend.dev` sender only reaches your own account until you verify a domain, or use Gmail SMTP.                                                          |
| Render cold start (≈50 s)                               | The scrape workflow pings `/health` first; interactive calls may take one retry.                                                                                             |
| Browser says "refused to connect"                       | The dev process stopped. Run `pnpm dev` again and wait for `[dev] web http://localhost:3000`; if port 3000 is taken, kill the stale process (the script prints the command). |
| `localhost` does not resolve on another device          | Use the LAN URL `pnpm dev` prints, or `pnpm dev --tunnel` for a public HTTPS URL.                                                                                            |

More: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

---

## License

MIT — see [LICENSE](LICENSE). Use it on your own job search; do not use it to spam employers.
