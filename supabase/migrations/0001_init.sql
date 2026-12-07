-- =============================================================================
--  GhostApply 2027 — initial schema
--  Postgres 15+ / Supabase. Run with:  supabase db reset
--
--  Design notes
--   • Every user-owned row is protected by RLS using auth.uid().
--   • `jobs` is shared reference data: authenticated users may read it, only
--     the service role (worker) writes to it.
--   • Embeddings are 768-dim (Gemini text-embedding-004). If you switch to the
--     local 384-dim model, see docs/EMBEDDINGS.md for the two-line change.
--   • Credentials are AES-256-GCM ciphertext produced by the worker; Postgres
--     never sees plaintext and never holds the key.
-- =============================================================================

set search_path = public, extensions;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
do $$
begin
  create type public.application_status as enum (
    'queued', 'draft', 'pending_approval', 'approved', 'submitted',
    'viewed', 'interview', 'offer', 'rejected', 'failed', 'withdrawn', 'manual'
  );
exception when duplicate_object then null;
end $$;

do $$
begin
  create type public.application_tier as enum ('A', 'B', 'C', 'manual');
exception when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- Utility trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles — 1:1 with auth.users
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               text not null,
  full_name           text,
  headline            text,
  location            text,
  timezone            text not null default 'UTC',
  preferences         jsonb not null default '{}'::jsonb,
  onboarding_complete boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-provision a profile for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- resumes
-- -----------------------------------------------------------------------------
create table if not exists public.resumes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  filename     text not null,
  storage_path text not null,
  mime_type    text not null default 'application/pdf',
  size_bytes   integer not null default 0 check (size_bytes >= 0),
  raw_text     text not null,
  parsed       jsonb not null default '{}'::jsonb,
  is_primary   boolean not null default false,
  embedding    vector(768),
  created_at   timestamptz not null default now()
);

create index if not exists resumes_user_idx on public.resumes (user_id, created_at desc);
create unique index if not exists resumes_one_primary_idx
  on public.resumes (user_id) where is_primary;

-- -----------------------------------------------------------------------------
-- jobs — shared, service-role written
-- -----------------------------------------------------------------------------
create table if not exists public.jobs (
  id           uuid primary key default gen_random_uuid(),
  source       text not null,
  external_id  text,
  company      text not null,
  title        text not null,
  location     text,
  remote       boolean not null default false,
  salary_min   integer,
  salary_max   integer,
  currency     text not null default 'USD',
  description  text not null,
  url          text not null,
  apply_url    text,
  apply_email  text,
  ats_type     text not null default 'unknown',
  tags         text[] not null default '{}',
  posted_at    timestamptz,
  dedupe_hash  text not null unique,
  embedding    vector(768),
  raw          jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index if not exists jobs_posted_idx on public.jobs (posted_at desc nulls last);
create index if not exists jobs_source_idx on public.jobs (source);
create index if not exists jobs_company_trgm_idx on public.jobs using gin (company gin_trgm_ops);
create index if not exists jobs_title_trgm_idx on public.jobs using gin (title gin_trgm_ops);
create index if not exists jobs_tags_idx on public.jobs using gin (tags);
create index if not exists jobs_embedding_idx
  on public.jobs using hnsw (embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- matches
-- -----------------------------------------------------------------------------
create table if not exists public.matches (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  job_id         uuid not null references public.jobs (id) on delete cascade,
  resume_id      uuid not null references public.resumes (id) on delete cascade,
  score          numeric(5, 2) not null check (score >= 0 and score <= 100),
  semantic_score numeric(5, 2) not null default 0 check (semantic_score >= 0 and semantic_score <= 100),
  llm_score      numeric(4, 2) check (llm_score >= 0 and llm_score <= 10),
  rationale      text,
  status         text not null default 'new'
                 check (status in ('new', 'shortlisted', 'generated', 'dismissed')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, job_id)
);

create index if not exists matches_user_score_idx on public.matches (user_id, score desc);
create index if not exists matches_status_idx on public.matches (user_id, status);

drop trigger if exists matches_set_updated_at on public.matches;
create trigger matches_set_updated_at
  before update on public.matches
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- applications
-- -----------------------------------------------------------------------------
create table if not exists public.applications (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  job_id           uuid not null references public.jobs (id) on delete cascade,
  match_id         uuid references public.matches (id) on delete set null,
  status           public.application_status not null default 'queued',
  tier             public.application_tier not null default 'manual',
  cover_letter     text,
  tailored_summary text,
  resume_pdf_path  text,
  applied_at       timestamptz,
  approved_at      timestamptz,
  error            text,
  external_ref     text,
  attempts         integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, job_id)
);

create index if not exists applications_user_status_idx
  on public.applications (user_id, status, updated_at desc);
create index if not exists applications_applied_idx
  on public.applications (user_id, applied_at desc nulls last);

drop trigger if exists applications_set_updated_at on public.applications;
create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- events — append-only audit trail
-- -----------------------------------------------------------------------------
create table if not exists public.events (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  application_id uuid references public.applications (id) on delete cascade,
  job_id         uuid references public.jobs (id) on delete set null,
  type           text not null,
  payload        jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);

create index if not exists events_user_idx on public.events (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- emails — IMAP reply detection + outbound log
-- -----------------------------------------------------------------------------
create table if not exists public.emails (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  application_id uuid references public.applications (id) on delete set null,
  direction      text not null check (direction in ('in', 'out')),
  from_addr      text,
  to_addr        text,
  subject        text,
  body           text,
  message_id     text unique,
  classification text,
  received_at    timestamptz,
  created_at     timestamptz not null default now()
);

create index if not exists emails_user_idx on public.emails (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- credentials — AES-256-GCM ciphertext only
-- -----------------------------------------------------------------------------
create table if not exists public.credentials (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  portal     text not null,
  label      text not null default 'default',
  ciphertext bytea not null,
  iv         bytea not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, portal, label)
);

drop trigger if exists credentials_set_updated_at on public.credentials;
create trigger credentials_set_updated_at
  before update on public.credentials
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- learning_insights — weekly self-improvement loop
-- -----------------------------------------------------------------------------
create table if not exists public.learning_insights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null,
  content    text not null,
  weight     numeric(5, 2) not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists insights_user_idx on public.learning_insights (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- digests
-- -----------------------------------------------------------------------------
create table if not exists public.digests (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  sent_at timestamptz not null default now(),
  stats   jsonb not null default '{}'::jsonb
);

-- -----------------------------------------------------------------------------
-- Convenience: rolling 24h application count (daily cap enforcement)
-- -----------------------------------------------------------------------------
create or replace function public.applications_today(p_user_id uuid)
returns integer
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::int
  from public.applications
  where user_id = p_user_id
    and created_at >= (date_trunc('day', now() at time zone 'utc') at time zone 'utc');
$$;

-- -----------------------------------------------------------------------------
-- Funnel stats (RLS-respecting view)
-- -----------------------------------------------------------------------------
create or replace view public.application_stats
with (security_invoker = true) as
select
  user_id,
  count(*) as total,
  count(*) filter (where status in ('submitted', 'viewed', 'interview', 'offer', 'rejected')) as applied,
  count(*) filter (where status in ('viewed', 'interview', 'offer')) as viewed,
  count(*) filter (where status in ('interview', 'offer')) as interviews,
  count(*) filter (where status = 'offer') as offers,
  count(*) filter (where status = 'rejected') as rejections,
  count(*) filter (where status = 'pending_approval') as pending_approval
from public.applications
group by user_id;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.resumes            enable row level security;
alter table public.jobs               enable row level security;
alter table public.matches            enable row level security;
alter table public.applications       enable row level security;
alter table public.events             enable row level security;
alter table public.emails             enable row level security;
alter table public.credentials        enable row level security;
alter table public.learning_insights  enable row level security;
alter table public.digests            enable row level security;

-- profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- resumes
drop policy if exists resumes_all_own on public.resumes;
create policy resumes_all_own on public.resumes
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- jobs: readable by any signed-in user, writable only by the service role
drop policy if exists jobs_read_authenticated on public.jobs;
create policy jobs_read_authenticated on public.jobs
  for select to authenticated using (true);

-- matches
drop policy if exists matches_all_own on public.matches;
create policy matches_all_own on public.matches
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- applications
drop policy if exists applications_all_own on public.applications;
create policy applications_all_own on public.applications
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- events: read-only to the user; written by the worker (service role)
drop policy if exists events_read_own on public.events;
create policy events_read_own on public.events
  for select to authenticated using (auth.uid() = user_id);

-- emails
drop policy if exists emails_read_own on public.emails;
create policy emails_read_own on public.emails
  for select to authenticated using (auth.uid() = user_id);

-- credentials
drop policy if exists credentials_all_own on public.credentials;
create policy credentials_all_own on public.credentials
  for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- insights
drop policy if exists insights_read_own on public.learning_insights;
create policy insights_read_own on public.learning_insights
  for select to authenticated using (auth.uid() = user_id);

-- digests
drop policy if exists digests_read_own on public.digests;
create policy digests_read_own on public.digests
  for select to authenticated using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- Grants (RLS still applies)
-- -----------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.resumes,
  public.matches, public.applications, public.events, public.emails,
  public.credentials, public.learning_insights, public.digests
  to authenticated;
grant select on public.jobs to authenticated;
grant select on public.application_stats to authenticated;
grant execute on function public.applications_today(uuid) to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- -----------------------------------------------------------------------------
-- Storage: one private bucket, paths scoped by user id
--   {user_id}/original/{filename}
--   {user_id}/generated/{application_id}.pdf
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

drop policy if exists resumes_storage_select on storage.objects;
create policy resumes_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists resumes_storage_insert on storage.objects;
create policy resumes_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists resumes_storage_update on storage.objects;
create policy resumes_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists resumes_storage_delete on storage.objects;
create policy resumes_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
