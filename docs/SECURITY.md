# Security & privacy

This project handles resumes, emails and (optionally) portal credentials. Treat the deployment
as production, even if it is a personal tool.

## Threat model

| Asset                  | Threat                                     | Mitigation                                                                     |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| Resume + personal data | Leaked database                            | RLS on every table; service role only on the server; private storage bucket    |
| Worker API             | Anyone on the internet calling `/v1/apply` | HMAC over the raw body, ±300 s skew, constant-time compare                     |
| Cron routes            | Forged scrape/digest calls                 | `Authorization: Bearer $CRON_SECRET`                                           |
| Portal passwords       | DB dump reveals them                       | AES-256-GCM with a key that lives only in the worker env                       |
| Session cookies        | XSS / CSRF                                 | Supabase SSR cookies (`httpOnly`, `sameSite=lax`), no tokens in `localStorage` |
| Application content    | Invented experience                        | Prompt constraints + `is_safe()` + deterministic fallback                      |
| User deletion          | Leftover files                             | GDPR route removes storage objects, then deletes the auth user (cascade)       |

## What is encrypted, and what is not

- **Encrypted at rest:** rows in `credentials` (`secret_ciphertext`), via
  `worker/app/core/security.py` AES-256-GCM. The key is `CREDENTIALS_ENCRYPTION_KEY` (base64,
  32 bytes). Rotating it invalidates existing ciphertexts by design.
- **Encrypted in transit:** all provider/Supabase calls use HTTPS; the worker URL must be HTTPS
  in production.
- **Not encrypted by this app:** Supabase's own at-rest encryption covers the database volume.
  Resume text, cover letters and job descriptions are stored as plain columns protected by RLS
  and the service boundary.

## HMAC protocol

```
x-worker-timestamp: 1712345678
x-worker-signature: 9f2c…   # hex(hmac_sha256(secret, "1712345678." + raw_body))
```

- The worker reads `await request.body()` once. FastAPI caches it, so the route sees the exact
  bytes that were signed.
- Replay protection is the timestamp window (±300 s); requests are idempotent where it matters
  (`applications_today` cap, terminal statuses are not overwritten).
- A leaked worker URL is useless without `WORKER_SHARED_SECRET`.
- Never put `WORKER_SHARED_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `CREDENTIALS_ENCRYPTION_KEY` or
  SMTP/IMAP passwords in a `NEXT_PUBLIC_*` variable. Those are inlined into the browser bundle.

## Row Level Security

Every user-owned table has:

```sql
using (auth.uid() = user_id)
```

`profiles` uses `id = auth.uid()`. `jobs` are readable by any authenticated user but writable
only by the service role. Storage policies restrict objects to `auth.uid()::text = (storage.foldername(name))[1]`.

Test it from the Supabase SQL editor with a user JWT (`set request.jwt.claims`) or by signing in
as user A and trying to select user B's resumes — you should get zero rows.

## Application safety

- `HUMAN_APPROVAL_MODE=true`, `APPLY_DRY_RUN=true` and `TIER_C_ENABLED=false` are the defaults.
- Tier C requires `confirm=true` **and** `TIER_C_ENABLED=true` **and** a non-dry-run instance.
- CAPTCHA markers abort the flow; the app never solves or bypasses them.
- No CSRF token extraction, no cookie replay, no login automation.
- Every attempt is written to `events`, including the reason for a `manual` outcome.
- The daily cap is enforced in SQL (`applications_today`) and clamped by
  `MAX_APPLICATIONS_PER_DAY`.

## Third-party data flows

| Destination                   | Data                                              | Notes                                                                   |
| ----------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| Supabase                      | Everything                                        | Your project, your region                                               |
| Gemini / Groq                 | Resume text, job descriptions, prompts            | Free tiers may retain data for product improvement; check current terms |
| Ollama                        | Nothing leaves the machine                        | Set `AI_PROVIDER_ORDER=ollama` to stay local                            |
| Resend / Gmail                | Cover letter, attachments, recipient              | Only when you approve or when a digest is sent                          |
| Greenhouse / Lever / Workable | Application fields, resume PDF                    | Equivalent to applying yourself                                         |
| Job boards                    | Standard HTTP GET with your configured user agent | No credentials sent                                                     |

If you want zero third-party AI exposure: run Ollama, set `AI_PROVIDER_ORDER=ollama`, and set
`EMBEDDING_PROVIDER=local` with the 384-dimension migration described in `.env.example`.

## GDPR / deletion

`POST /api/gdpr/delete`:

1. Recursively lists and removes every storage object under `userId/`.
2. Signs the session out.
3. Calls `auth.admin.deleteUser(userId)`.

Foreign keys use `ON DELETE CASCADE`, so profiles, resumes, matches, applications, events,
emails, credentials, insights and digests are removed. Backups may retain data until Supabase's
backup window expires.

## Operational checklist

- [ ] `WORKER_SHARED_SECRET`, `CRON_SECRET`, `CREDENTIALS_ENCRYPTION_KEY` generated with
      `openssl rand`.
- [ ] Worker reachable only over HTTPS; Render URL not posted publicly.
- [ ] `APPLY_DRY_RUN=true` until you have inspected at least one full application.
- [ ] `TIER_C_ENABLED=false` unless you understand the portal's terms.
- [ ] Supabase email confirmation enabled; leaked-password protection enabled.
- [ ] Rotate keys if a laptop or CI secret is lost.
- [ ] Review `events` after enabling real submissions.

## Disclosure

This is a personal, self-hosted project with no hosted service. If you deploy it and find a
vulnerability in your instance, rotate the affected keys first, then patch. Do not test against
job boards or ATS providers without permission.
