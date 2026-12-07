# Troubleshooting

## `http://localhost:3000` refuses to connect

1. Start from the **repository root**, not `app/`:

   ```bash
   pnpm dev
   ```

   You should see both `[dev] web http://localhost:3000` and
   `[dev] worker http://127.0.0.1:8001`. If the script exits immediately, it prints the reason.

2. `[dev] port 3000 is already in use` — an old dev server survived a Ctrl+C. Stop it:

   ```powershell
   netstat -ano | findstr :3000
   taskkill /PID <pid> /T /F
   ```

   (macOS/Linux: `lsof -i :3000`, then `kill <pid>`.)

3. The worker fails to start: create the venv and install its deps (once):

   ```bash
   cd worker
   python -m venv .venv
   .venv\Scripts\activate        # Windows
   # source .venv/bin/activate   # macOS/Linux
   pip install -e ".[dev]"
   cd ..
   pnpm dev
   ```

4. Run `pnpm setup:env` if `app/.env.local` / `worker/.env` are missing. The landing page works
   without them, but sign-in needs the Supabase values. `http://localhost:3000/api/health` lists
   every missing variable.

5. First compile is slow (10–20 s). Watch the terminal for `Ready`; refreshing too early shows a
   connection error.

## Boot & configuration

### `Missing required environment variables: SUPABASE_URL, …`

The worker reads `worker/.env`. Copy `.env.example` there and fill at least:

```
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
WORKER_SHARED_SECRET=
```

`CREDENTIALS_ENCRYPTION_KEY` is only required when you store portal credentials, but generate it
now: `openssl rand -base64 32` (must decode to exactly 32 bytes).

In development the worker logs a warning and keeps running; in production
(`NODE_ENV=production`) it refuses to boot. Render must set `NODE_ENV=production`.

### `NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required`

Next.js reads `app/.env.local`. Copy `.env.example` there. `NEXT_PUBLIC_*` values are inlined at
**build** time — on Vercel, change them and redeploy; restarting is not enough.

### `pnpm install` fails with `ERR_PNPM_IGNORED_BUILDS`

pnpm 11 blocks postinstall scripts. `pnpm-workspace.yaml` already allows `esbuild`. If you add a
native dependency, add it under `allowBuilds` and re-run.

### `Cannot find module 'pdf-parse'` at runtime

`pdf-parse` is listed in `serverComponentsExternalPackages`. Do not import it from a Client
Component. The resume route uses a dynamic `import()` inside a Node runtime handler.

## Auth

### Sign-up says "check your inbox" but no email arrives

- Supabase's built-in SMTP is heavily rate-limited. For real use, configure custom SMTP under
  **Authentication → Emails → SMTP Settings**.
- Check spam.
- In local Supabase, emails are captured by Inbucket at <http://localhost:54324>.

### Callback redirects to `/login?error=...`

- The redirect URL must be allow-listed in Supabase **Authentication → URL Configuration**.
- Use the exact origin, including port: `http://localhost:3000/callback`.
- PKCE codes are single-use; opening an old link twice fails by design.

### Stuck in a redirect loop between `/login` and `/dashboard`

Clear site cookies. Confirm `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
belong to the same project. `middleware.ts` refreshes the session on every request; if the anon
key is wrong, `getUser()` always returns null.

## Dashboard / data

### Pages render but every list is empty

RLS is doing its job. Check:

```sql
select id, user_id from resumes;
```

as the signed-in user (not the service role). If rows exist with a different `user_id`, you are
looking at another account's data. The app never bypasses RLS except in explicit admin routes.

### `permission denied for table jobs` when the worker inserts

`SUPABASE_SERVICE_ROLE_KEY` is missing or wrong. The worker must use the service role; the
browser must not.

### Resume upload returns 415/422

- Only PDF and DOCX are accepted.
- A scanned/image-only PDF has no text layer → export a text PDF or upload DOCX.
- 5 MB maximum.
- If the worker is asleep, the parse call can time out. Retry once; the app surfaces the worker
  error verbatim.

### "Could not save resume: duplicate key … resumes_one_primary"

The upload route clears `is_primary` before inserting, but two concurrent uploads can race. Retry
once. The partial unique index is intentional: exactly one primary resume per user.

## Matching

### `Scored 0 jobs`

- No primary resume → upload one.
- All jobs already have a match for this user and `rescore=false` → use **Re-run scorer** or
  `{"rescore":true}`.
- Embedding provider unavailable → check `GEMINI_API_KEY`; the worker logs the HTTP status.

### Scores are all identical / suspiciously low

- Without an AI key the score is lexical or semantic-only. That is expected.
- `EMBEDDING_DIMENSIONS` must match the vector column (768 by default). Changing it without
  altering the column breaks inserts with `expected 768 dimensions`.

### LLM second pass never runs

`LLM_SECOND_PASS=true` and `LLM_SECOND_PASS_LIMIT > 0`. Only the top N candidates are sent to
the LLM; the rest keep the semantic-only score.

## Generation

### Cover letter looks like a template

That is the deterministic fallback. It happens when:

- no AI key is configured,
- every provider returned 429/5xx,
- the model output failed `is_safe()` (placeholders, lorem ipsum, too short).

The fallback is intentionally boring but factual. Fix the key/quota first.

### PDF packet is missing

Playwright could not launch Chromium. Locally run `playwright install chromium`; in Docker the
Dockerfile does it; on Render the first deploy must finish the browser download. The application
still proceeds with the original resume attached.

## Applying

### Tier A always returns 403 or "manual"

Expected. Many Greenhouse/Lever/Workable forms require a CSRF token, a signed session or a
CAPTCHA. The dispatcher refuses to bypass those. Enable Tier C (`TIER_C_ENABLED=true`) and
approve manually, or apply yourself.

### Approve does nothing

- `APPLY_DRY_RUN=true` returns a preview and keeps the row at `pending_approval`. That is the
  default. Set it to `false` in `worker/.env` when ready.
- `HUMAN_APPROVAL_MODE=true` requires `confirm=true`; the dashboard sends it, raw API calls must
  include it.
- Daily cap reached → status becomes `manual` with "Daily cap reached".

### Browser automation fails with `Executable doesn't exist`

```
cd worker
playwright install chromium
```

On Linux CI also `playwright install-deps chromium` (or use the Docker image, which does both).

### Screenshot missing from an application event

The storage upload failed (bucket policy or service key). The submission itself may still have
succeeded; check the portal and the `events` payload.

## Email

### Resend returns 403 "You can only send testing emails to your own email address"

Verify a domain in Resend and set `EMAIL_FROM` to an address on it. Or configure Gmail SMTP:

```
SMTP_USER=you@gmail.com
SMTP_PASS=<16-character app password>
```

Gmail requires 2FA before app passwords are available. `EMAIL_FROM` may still say Resend; the
SMTP path uses `SMTP_USER` as the envelope sender.

### IMAP sync fails with `AUTHENTICATIONFAILED`

- Use an app password, not your account password.
- Enable IMAP in Gmail settings.
- `IMAP_USER` / `IMAP_PASS` are distinct from the SMTP pair; fill both.
- The sync only reads `IMAP_MAILBOX` (default `INBOX`); replies filed by filters elsewhere are
  invisible.

### Digest not sent

- `send_digests` only includes `profiles.onboarding_complete = true`.
- No email provider configured → `send_email` returns false and the digest is skipped.
- The digest workflow runs at 08:00 UTC; check **Actions → Daily digest** logs.

## Deploy

### Render service is slow on the first request

Free services sleep after 15 minutes. The scrape workflow polls `/health` up to 18 times. For
interactive calls, retry once.

### Vercel function times out (504)

`/api/match` and `/api/apply` can exceed 60 s on Hobby when the worker is cold. Warm the worker
with `/api/health` first, or run those operations from a GitHub Actions workflow calling the
worker directly (`scripts/worker_call.py`).

### `Module not found: Can't resolve '@ghostapply/shared'`

- Run `pnpm install` from the repo root, not from `app/`.
- Vercel root directory must be `app` and the install command must run at the repo root
  (`pnpm install` with the workspace file available). If your Vercel setup only uploads `app/`,
  set the root to the repository root instead.
- `next.config.mjs` must keep `transpilePackages: ['@ghostapply/shared']`.

### GitHub Actions workflow does not run on schedule

- Scheduled workflows are disabled after 60 days of repository inactivity; push a commit or
  click **Enable workflow**.
- Cron in Actions is UTC and may be delayed during peak load.
- Private repos consume minutes; check **Settings → Billing**.

### `gh` push rejected: `refusing to allow a Personal Access Token to create … workflow`

The token needs the `workflow` scope. Re-authenticate:

```bash
gh auth login -s repo,workflow
```

## Still stuck?

1. Check `/api/health` — it lists missing env vars and worker reachability.
2. Check worker logs (`docker compose logs -f worker`, Render logs, or the terminal running
   uvicorn).
3. Query `events` for the failing application — the payload includes the tier, message and
   screenshot path.
4. Run the unit suites to rule out a regression:

```bash
pnpm --filter @ghostapply/web test
cd worker && python -m pytest -q
```
