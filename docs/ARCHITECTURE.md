# Architecture

Three runtimes, one database, one shared type contract.

```
Next.js (Vercel) ──HMAC──► FastAPI (Render) ──► Gemini / Groq / Ollama
      │                         │
      │                         ├──► Resend / Gmail SMTP + IMAP
      │                         ├──► Greenhouse / Lever / Workable (HTTP, Playwright)
      │                         └──► Job board APIs (Remotive, RemoteOK, …)
      │
      ├──► Supabase Auth (cookies, PKCE)
      └──► Supabase Postgres (RLS) + private Storage
```

## Responsibilities

| Layer                  | Owns                                                                                         | Never does                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Next.js** (`app/`)   | UI, session cookies, file upload text extraction, interactive API routes, cron entrypoints   | Store a service key in the browser, call the worker without HMAC |
| **Worker** (`worker/`) | Scraping, embeddings, LLM calls, PDF rendering, ATS/email/browser submission, IMAP, learning | Trust an unsigned request, serve the browser directly            |
| **Supabase**           | Source of truth, RLS, storage, auth                                                          | Business logic beyond `applications_today()` and triggers        |

## Data model

```
profiles ──< resumes
    │            │
    │            └──< matches >── jobs
    │                    │
    ├──< applications ───┘
    │        │
    │        ├──< emails
    │        └──< events
    ├──< credentials          (AES-256-GCM ciphertext)
    ├──< learning_insights
    └──< digests
```

- `profiles.id` references `auth.users(id)` with `ON DELETE CASCADE`. Deleting the auth user
  removes every dependent row, which is what `/api/gdpr/delete` relies on.
- `jobs` are global (shared across users); `matches` are per user with
  `UNIQUE(user_id, job_id)`.
- `jobs.dedupe_hash` is `FNV-1a 64(normalize(company)|normalize(title)|normalize(location))`.
  The Python and TypeScript implementations are pinned to the same test constant.
- `jobs.embedding` and `resumes.embedding` are `vector(768)` with an HNSW cosine index.
- `applications_today(uuid)` is a `SECURITY DEFINER` SQL function used by the dispatcher for the
  daily cap; it avoids a race between two concurrent applies.
- `application_stats` is a view used by the dashboard; it aggregates counts per user.

See `supabase/migrations/0001_init.sql` for the exact DDL, indexes, RLS policies and storage
policies.

## Request security

Every worker call is:

```
POST /v1/<route>
content-type: application/json
x-worker-timestamp: <unix seconds>
x-worker-signature: hex(hmac_sha256(WORKER_SHARED_SECRET, f"{timestamp}.{raw_body}"))
```

The worker rejects a missing header, a timestamp more than 300 s away, or a signature mismatch
(constant-time compare). The raw body is read once and both the dependency and the route parse
that same bytes object, so there is no JSON re-serialisation mismatch.

Cron routes (`/api/cron/*`) are protected by `Authorization: Bearer $CRON_SECRET`; Vercel and
GitHub Actions can both send it.

## Matching pipeline

1. `run_matching(user_id)` loads the primary resume.
2. If `resumes.embedding` is empty, embed `raw_text` once and persist it.
3. Select jobs without a match for that user (or all jobs when `rescore=true`), newest first,
   capped at `MAX_JOBS_PER_RUN`.
4. Embed jobs in batches, compute cosine similarity, rescale to 0–100.
5. Sort, take the top `LLM_SECOND_PASS_LIMIT`, ask the provider router for strict JSON.
6. Combine `0.65 × semantic + 0.35 × llm`; persist `matches`.
7. Return `{scored, above_threshold, queued}`.

Learning insights are appended to the candidate snapshot when present, so previous interview
and rejection patterns influence the second pass.

## Generation pipeline

```
match → generate_for_match → AI (or fallback) → sanitise → validate → packet PDF → application row
```

The generator receives the parsed resume JSON, not raw PDF prose, and a system prompt that
forbids inventing facts. `is_safe()` rejects placeholders, lorem ipsum, too-short output and
obvious prompt leakage. Failure at any point falls back to `fallback_documents()`, which is a
pure function over resume facts.

## Application state machine

```
queued ──► draft ──► pending_approval ──► submitted ──► viewed ──► interview ──► offer
              │              │                │            │           │
              │              └──► manual      └──► failed  └──► rejected
              └──► approved
```

- `apply(confirm=false)` moves a draft to `pending_approval`.
- `apply(confirm=true)` with dry-run on returns a preview and keeps `pending_approval`.
- Terminal statuses are never overwritten by a retry.
- Each transition writes an `events` row (`apply_submitted`, `apply_manual`, …) with the tier,
  message and screenshot path.

## Failure behaviour

| Failure                        | Behaviour                                                                   |
| ------------------------------ | --------------------------------------------------------------------------- |
| Every AI provider rate-limited | Lexical/fallback scoring and deterministic cover letter                     |
| Embedding provider down        | Matching returns zero scored jobs and logs; scrape is unaffected            |
| ATS returns 403/CAPTCHA        | Tier C if enabled, else `manual`                                            |
| Resend quota exhausted         | `send_email` falls back to SMTP if configured, else returns false           |
| Render cold start              | `/health` warm-up with retries; interactive calls surface a retryable error |
| Screenshot upload fails        | Application still proceeds; event notes no screenshot                       |

## Why no queue/broker?

The workload is a handful of cron runs per day for a single user. Postgres rows plus the
`applications_today()` cap give idempotency without adding Redis or a worker pool. If you scale
to many users, add `SELECT … FOR UPDATE SKIP LOCKED` on a `jobs_queue` table — the service
boundaries already allow it.
