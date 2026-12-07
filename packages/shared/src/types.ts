/**
 * Shared domain types. These mirror the Postgres schema in
 * `supabase/migrations/0001_init.sql` one-to-one, so both the Next.js app and
 * the FastAPI worker speak the same language.
 */

export type JobSource =
  | 'remotive'
  | 'remoteok'
  | 'arbeitnow'
  | 'himalayas'
  | 'jobicy'
  | 'weworkremotely_rss'
  | 'manual';

export type AtsType = 'greenhouse' | 'lever' | 'workable' | 'email' | 'unknown';

export type Seniority = 'intern' | 'junior' | 'mid' | 'senior' | 'lead' | 'any';

export type ApplicationStatus =
  | 'queued'
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'submitted'
  | 'viewed'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'failed'
  | 'withdrawn'
  | 'manual';

export type ApplicationTier = 'A' | 'B' | 'C' | 'manual';

export type MatchStatus = 'new' | 'shortlisted' | 'generated' | 'dismissed';

export interface UserPreferences {
  roles: string[];
  locations: string[];
  remote_only: boolean;
  salary_min: number | null;
  seniority: Seniority;
  keywords: string[];
  excluded_companies: string[];
  human_approval: boolean;
  daily_limit: number;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  headline: string | null;
  location: string | null;
  timezone: string;
  preferences: UserPreferences;
  onboarding_complete: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExperienceItem {
  company: string;
  title: string;
  start: string | null;
  end: string | null;
  location: string | null;
  bullets: string[];
}

export interface EducationItem {
  institution: string;
  degree: string | null;
  field: string | null;
  start: string | null;
  end: string | null;
}

export interface ProjectItem {
  name: string;
  description: string;
  url: string | null;
  technologies: string[];
}

/** Output of the LLM resume parser. Facts only — never invented. */
export interface ParsedResume {
  name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  links: string[];
  summary: string | null;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
}

export interface Resume {
  id: string;
  user_id: string;
  filename: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  raw_text: string;
  parsed: ParsedResume;
  is_primary: boolean;
  embedding: number[] | null;
  created_at: string;
}

export interface Job {
  id: string;
  source: JobSource;
  external_id: string | null;
  company: string;
  title: string;
  location: string | null;
  remote: boolean;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  description: string;
  url: string;
  apply_url: string | null;
  apply_email: string | null;
  ats_type: AtsType;
  tags: string[];
  posted_at: string | null;
  dedupe_hash: string;
  created_at: string;
  last_seen_at: string;
  /** Joined only, never persisted. */
  match?: Match | null;
}

export interface Match {
  id: string;
  user_id: string;
  job_id: string;
  resume_id: string;
  score: number;
  semantic_score: number;
  llm_score: number | null;
  rationale: string | null;
  status: MatchStatus;
  created_at: string;
  updated_at: string;
  job?: Job;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  match_id: string | null;
  status: ApplicationStatus;
  tier: ApplicationTier;
  cover_letter: string | null;
  tailored_summary: string | null;
  resume_pdf_path: string | null;
  applied_at: string | null;
  approved_at: string | null;
  error: string | null;
  external_ref: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
  job?: Job;
  match?: Match;
}

export interface ApplicationEvent {
  id: number;
  user_id: string;
  application_id: string | null;
  job_id: string | null;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface LearningInsight {
  id: string;
  user_id: string;
  kind: string;
  content: string;
  weight: number;
  created_at: string;
}

export interface DigestStats {
  new_matches: number;
  auto_applied: number;
  pending_approval: number;
  interviews: number;
  rejections: number;
  top_jobs: Array<{ title: string; company: string; score: number; id: string }>;
}

/* ------------------------------------------------------------------ */
/* API envelopes                                                       */
/* ------------------------------------------------------------------ */

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: string };

export interface MatchRunResult {
  scored: number;
  above_threshold: number;
  queued: number;
}

export interface GenerateResult {
  application_id: string;
  cover_letter: string;
  tailored_summary: string;
  pdf_path: string | null;
}

export interface ApplyResult {
  application_id: string;
  status: ApplicationStatus;
  tier: ApplicationTier;
  dry_run: boolean;
  message: string;
}

export interface ScrapeResult {
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  sources: Record<string, number>;
}

export interface DigestResult {
  sent: boolean;
  to: string | null;
  stats: DigestStats;
}
