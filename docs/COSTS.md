# $0/month cost model

Prices and limits checked against provider documentation in 2026. Free tiers change; verify
before relying on them.

## The bill

| Provider                | Free tier used                                          | Ours                         | Cost           |
| ----------------------- | ------------------------------------------------------- | ---------------------------- | -------------- |
| Supabase                | 500 MB DB, 1 GB storage, 50k MAU, 2 GB egress           | ~50–150 MB DB, <100 MB files | **$0**         |
| Vercel Hobby            | 100 GB bandwidth, 100 GB-h functions, 60 s max duration | <1 GB/month                  | **$0**         |
| Render free web service | 750 h/month, sleeps after 15 min                        | 1 service, mostly asleep     | **$0**         |
| GitHub Actions          | 2,000 min/month private; unlimited public               | ~360 min/month               | **$0**         |
| Google AI Studio        | Gemini 2.0 Flash free tier, ~15 RPM, 1M tokens/day      | ~200 scoring calls/day max   | **$0**         |
| Groq                    | Free, rate-limited                                      | fallback only                | **$0**         |
| Ollama                  | local                                                   | optional last resort         | **$0**         |
| Resend                  | 100 emails/day, 3,000/month                             | ≤30 applies + 1 digest/day   | **$0**         |
| Gmail SMTP/IMAP         | personal account                                        | reply sync                   | **$0**         |
| Job board APIs          | public                                                  | 4 scrapes/day × 6 sources    | **$0**         |
| **Total**               |                                                         |                              | **$0 / month** |

## Sizing math

- **Actions:** 4 scrapes/day × ~3 min = 12 min/day ≈ 360 min/month. Add ~30 min for CI.
  Private repos include 2,000 min; public repos are unlimited.
- **Emails:** worst case 30 Tier B applies + 1 digest = 31/day ≈ 930/month, under Resend's
  3,000 and under the 100/day cap.
- **AI tokens:** matching sends the top ~25 jobs to the LLM per run. At ~1.5k tokens per job
  (prompt + response), 6 runs/day ≈ 225k tokens, well below 1M/day. Embeddings are batched and
  cached on the resume.
- **Database:** a job row with a 4–8 kB description × 200 new jobs/day × 90 days ≈ 100 MB.
  Embeddings are 768 × 4 bytes ≈ 3 kB per job, ~50 MB. Both fit in 500 MB; prune if needed.
- **Storage:** original resume (≤5 MB) + one packet PDF per application (~100 kB) × 30/day
  ≈ 90 MB/month. Prune old packets yearly or store only the latest per application.

## Keeping it at $0

### Prune old jobs

Run monthly in the Supabase SQL editor (or schedule it from a workflow):

```sql
-- Jobs no longer referenced by any match/application and older than 90 days.
delete from jobs j
where j.last_seen_at < now() - interval '90 days'
  and not exists (select 1 from matches m where m.job_id = j.id)
  and not exists (select 1 from applications a where a.job_id = j.id);
```

### Prune generated packets

```sql
-- Keep the newest packet per application; delete older storage objects by path.
select id, resume_pdf_path from applications
where resume_pdf_path is not null
order by updated_at desc offset 200;
```

Then delete those prefixes in **Storage → resumes → <user>/packets**.

### Supabase pause

Free projects pause after 7 days of inactivity. The keep-alive workflow runs every 3 days. If it
is disabled, the first request after a pause may fail until you resume the project from the
dashboard.

### Render cold starts

Free services sleep after 15 minutes. That is free, not broken. If 50 s cold starts hurt, the
cheapest fix is Render's $7/month Starter — that is the only realistic paid upgrade and it is
optional.

## What actually costs money

| Item                        | Cost                     | Required?                                                    |
| --------------------------- | ------------------------ | ------------------------------------------------------------ |
| Domain registration         | ~$10–15/year             | No, `*.vercel.app` is fine                                   |
| Render Starter (no sleep)   | $7/month                 | No                                                           |
| Vercel Pro (commercial use) | $20/month                | Only if you commercialise it; Hobby is for personal projects |
| Extra Supabase storage      | $0.021/GB                | No, with pruning                                             |
| Resend Pro                  | $20/month for 50k emails | No, at 1–30 emails/day                                       |

## Free-tier terms to know

- **Vercel Hobby** is for personal, non-commercial projects. Running this for yourself is fine.
- **Gemini free tier** may use prompts to improve Google products. Use Groq or Ollama if that
  matters.
- **Resend** without a verified domain can only send to the email address on your own account.
  Verify a domain (free) or use Gmail SMTP for real applications.
- **Render** may restart free services at any time; the pipeline is designed to be idempotent.
- **GitHub Actions** scheduled workflows can be delayed during peak times; the 6-hour cadence
  is a target, not a guarantee.
