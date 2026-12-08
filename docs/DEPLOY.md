# Deploy for $0

Target topology:

| Piece                     | Host                   | Plan             |
| ------------------------- | ---------------------- | ---------------- |
| Dashboard + API routes    | Vercel                 | Hobby            |
| FastAPI worker            | Render                 | Free web service |
| Postgres / Auth / Storage | Supabase               | Free             |
| Scheduling                | GitHub Actions         | Free minutes     |
| AI                        | Gemini → Groq → Ollama | Free tiers       |

## 0. Prerequisites

- GitHub account (Actions enabled)
- Supabase, Vercel and Render accounts (GitHub login is fine)
- A Gemini key and/or Groq key, and a Resend key or Gmail app password

## 1. Supabase

> **Fastest path (what the live deployment uses).** Vercel's Marketplace can create the
> free project and inject `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
> `SUPABASE_SERVICE_ROLE_KEY` into Production and Preview:
>
> ```bash
> vercel integration add supabase --billing-plan free --meta region=iad1
> ```
>
> Accept the Marketplace terms in the browser when prompted, then run the migration in
> step 2 and set the URLs in step 5. Billing stays on the Supabase Free plan ($0/month).
> The manual path below produces the same configuration.

1. **New project** → choose the free plan → pick a region near Render (e.g. Frankfurt).
2. **SQL Editor** → paste `supabase/migrations/0001_init.sql` → **Run**.
   - Creates enums, tables, indexes, `vector(768)`, RLS policies, the private `resumes` bucket,
     `applications_today()` and the `application_stats` view.
3. Optional: run `supabase/seed.sql` for demo jobs.
4. **Project Settings → API** → copy:
   - Project URL
   - `anon` public key
   - `service_role` secret (server only)
5. **Authentication → URL Configuration**:
   - Site URL: `https://YOUR-APP.vercel.app`
   - Redirect URLs: `https://YOUR-APP.vercel.app/**`, plus `http://localhost:3000/**` and
     `http://ghostapply.local:3000/**` for local development (`/**` covers `/callback`).
6. **Authentication → Providers → Email**: keep “Confirm email” on. Supabase's built-in SMTP is
   rate-limited; for production, configure custom SMTP under **Authentication → Emails**.

> Free projects pause after 7 days without activity. `.github/workflows/keep-alive.yml` pings
> the REST API every 3 days.

## 2. Render (worker)

> Deploying only the web app is a valid starting point: `/api/resume/parse` falls back to a
> conservative local extractor, so a new user can still finish onboarding. Scraping, matching,
> draft generation and reply sync need this worker.

1. Push this repository to GitHub (private is fine).
2. Render Dashboard → **New → Blueprint** → select the repo (or use the deploy button in the
   README).
3. Render reads `render.yaml` at the repository root and proposes `ghostapply-worker` (Docker,
   free).
4. Fill every `sync: false` secret:

   ```
   SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...
   WORKER_SHARED_SECRET=$(openssl rand -hex 32)
   CREDENTIALS_ENCRYPTION_KEY=$(openssl rand -base64 32)
   APP_URL=https://YOUR-APP.vercel.app
   GEMINI_API_KEY=...
   GROQ_API_KEY=...
   RESEND_API_KEY=...
   EMAIL_FROM="GhostApply <onboarding@resend.dev>"
   SMTP_USER=you@gmail.com
   SMTP_PASS=your-app-password
   IMAP_USER=you@gmail.com
   IMAP_PASS=your-app-password
   ```

5. Deploy. First build downloads Chromium (~2–4 min). Wait for `/health` to return 200.
6. Copy the service URL (`https://ghostapply-worker.onrender.com`).

> **Cold starts:** free services sleep after 15 minutes. The first request may take ~50 s.
> The scrape workflow warms `/health` before calling `/v1/autopilot`.

## 3. Vercel (web)

1. **Add New → Project** → import the repo.
2. **Root Directory:** `app`
3. Enable **Include source files outside of the Root Directory** (the app imports
   `packages/shared` and the pnpm lockfile lives at the repo root).
4. Framework preset: Next.js (auto-detected). Override the commands:
   - Install command: `pnpm -C .. install --frozen-lockfile`
   - Build command: `pnpm run build`

   > A plain `pnpm install` inside `app/` fails with "Headless installation requires a
   > pnpm-lock.yaml file" because the lockfile is one level up. `-C ..` fixes it, and the
   > source-files setting makes Vercel upload that lockfile plus `packages/shared`.

5. Environment variables (Production + Preview):

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   SUPABASE_STORAGE_BUCKET=resumes
   WORKER_BASE_URL=https://ghostapply-worker.onrender.com
   WORKER_SHARED_SECRET=<same as Render>
   CRON_SECRET=$(openssl rand -hex 32)
   RESEND_WEBHOOK_SECRET=whsec_...        # optional, for /api/webhooks/resend
   NEXT_PUBLIC_APP_URL=https://YOUR-APP.vercel.app
   ```

6. Deploy, then update the Supabase Site URL / redirect URLs with the real domain.
7. Visit `/api/health`; it reports missing env vars, worker reachability and configured
   integrations.

### Deploy from the CLI (already linked)

```bash
npm install --global vercel@latest
vercel login
vercel link --repo            # once, from the repo root
vercel deploy --prod          # run from the repo root, not from app/
```

Run CLI deploys from the **repo root**. Deploying from `app/` uploads only that folder, so
Vercel cannot find `pnpm-lock.yaml` or `packages/shared` and the install step fails.

The project for this repository already has:

| Setting                    | Value                                  |
| -------------------------- | -------------------------------------- |
| Root Directory             | `app`                                  |
| Include files outside root | on                                     |
| Install Command            | `pnpm -C .. install --frozen-lockfile` |
| Build Command              | `pnpm run build`                       |
| Deployment Protection      | off (public production URL)            |

> Vercel Hobby allows 2 cron jobs, once per day. This project does **not** use Vercel Cron for
> the scrape; GitHub Actions does it every 6 hours. `/api/cron/scrape` and `/api/cron/digest`
> exist if you want to trigger them manually or from Actions.

## 4. GitHub Actions secrets

Repository → **Settings → Secrets and variables → Actions**:

| Secret                 | Used by                    | Value          |
| ---------------------- | -------------------------- | -------------- |
| `WORKER_BASE_URL`      | scrape, digest, keep-alive | Render URL     |
| `WORKER_SHARED_SECRET` | scrape, digest             | same as Render |
| `SUPABASE_URL`         | keep-alive                 | project URL    |
| `SUPABASE_ANON_KEY`    | keep-alive                 | anon key       |

`CRON_SECRET` is only needed if you switch the workflows to call the Vercel routes instead of
the worker. Both patterns are supported.

Schedules:

- `scrape.yml` — `0 */6 * * *`
- `digest.yml` — `0 8 * * *`
- `keep-alive.yml` — `17 4 */3 * *`
- `ci.yml` — push/PR

## 5. First run

1. Open the Vercel URL → sign up → confirm email.
2. Complete onboarding (resume + preferences).
3. Dashboard → **Score new jobs**.
4. Manually run **Actions → Scrape and match → Run workflow** to verify the worker.
5. Approve a draft with dry-run on; inspect the returned message.
6. When confident: Render → Environment → `APPLY_DRY_RUN=false` (and optionally
   `TIER_C_ENABLED=true`). Keep `HUMAN_APPROVAL_MODE=true`.

## 6. Custom domain (optional, still $0 for the software)

- Vercel → Project → Domains → add your domain (registration costs money).
- Render → Service → Settings → Custom Domain → add `worker.yourdomain.com`.
- Update `WORKER_BASE_URL` in Vercel, `APP_URL` in Render, Supabase redirect URLs and the
  Actions secret.
- Resend → Domains → verify DNS → change `EMAIL_FROM` to `you@yourdomain.com`. Until then,
  Resend's test sender only delivers to your own account address.

## 7. Rollback

- Vercel → Deployments → previous deployment → **Promote to Production**.
- Render → Events → select a previous deploy → **Redeploy**.
- Database: migrations are additive; restore from Supabase **Database → Backups** if needed.

## 8. Alternative: everything on one VM

`docker compose up --build` runs web + worker. Put Caddy/nginx in front, point the Supabase
env at the cloud project, and run the scrape via host cron:

```cron
0 */6 * * * cd /srv/ghostapply && python scripts/worker_call.py /v1/autopilot --body '{"match":true}' >> /var/log/ghostapply.log 2>&1
```
