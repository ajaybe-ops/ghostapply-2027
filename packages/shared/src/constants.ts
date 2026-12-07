import type {
  ApplicationStatus,
  ApplicationTier,
  AtsType,
  JobSource,
  Seniority,
  UserPreferences,
} from './types';

export const APP_NAME = 'GhostApply 2027';

export const MATCH_THRESHOLD = 70;

export const DEFAULT_DAILY_LIMIT = 30;

export const DEFAULT_PREFERENCES: UserPreferences = {
  roles: [],
  locations: [],
  remote_only: true,
  salary_min: null,
  seniority: 'any',
  keywords: [],
  excluded_companies: [],
  human_approval: true,
  daily_limit: DEFAULT_DAILY_LIMIT,
};

export const SENIORITY_OPTIONS: ReadonlyArray<{ value: Seniority; label: string }> = [
  { value: 'any', label: 'Any level' },
  { value: 'intern', label: 'Internship' },
  { value: 'junior', label: 'Junior' },
  { value: 'mid', label: 'Mid-level' },
  { value: 'senior', label: 'Senior' },
  { value: 'lead', label: 'Lead / Staff' },
];

export const JOB_SOURCES: ReadonlyArray<{ id: JobSource; label: string; homepage: string }> = [
  { id: 'remotive', label: 'Remotive', homepage: 'https://remotive.com' },
  { id: 'remoteok', label: 'RemoteOK', homepage: 'https://remoteok.com' },
  { id: 'arbeitnow', label: 'Arbeitnow', homepage: 'https://www.arbeitnow.com' },
  { id: 'himalayas', label: 'Himalayas', homepage: 'https://himalayas.app' },
  { id: 'jobicy', label: 'Jobicy', homepage: 'https://jobicy.com' },
  {
    id: 'weworkremotely_rss',
    label: 'We Work Remotely',
    homepage: 'https://weworkremotely.com',
  },
];

/** Kanban columns, in funnel order. `failed`/`manual` live in a side rail. */
export const APPLICATION_COLUMNS: ReadonlyArray<{
  status: ApplicationStatus;
  label: string;
  tone: 'neutral' | 'info' | 'success' | 'danger';
}> = [
  { status: 'draft', label: 'Draft', tone: 'neutral' },
  { status: 'pending_approval', label: 'Needs review', tone: 'info' },
  { status: 'submitted', label: 'Applied', tone: 'info' },
  { status: 'viewed', label: 'Viewed', tone: 'neutral' },
  { status: 'interview', label: 'Interview', tone: 'success' },
  { status: 'offer', label: 'Offer', tone: 'success' },
  { status: 'rejected', label: 'Rejected', tone: 'danger' },
];

export const ALL_APPLICATION_STATUSES: ReadonlyArray<ApplicationStatus> = [
  'queued',
  'draft',
  'pending_approval',
  'approved',
  'submitted',
  'viewed',
  'interview',
  'offer',
  'rejected',
  'failed',
  'withdrawn',
  'manual',
];

export const TIER_LABELS: Record<ApplicationTier, string> = {
  A: 'API / ATS',
  B: 'Email',
  C: 'Browser',
  manual: 'Manual',
};

export const ATS_LABELS: Record<AtsType, string> = {
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  workable: 'Workable',
  email: 'Email',
  unknown: 'Portal',
};

/** Statuses that mean a human (or the system) actually sent something. */
export const SENT_STATUSES: ReadonlyArray<ApplicationStatus> = [
  'submitted',
  'viewed',
  'interview',
  'offer',
  'rejected',
];

export const REPLY_STATUSES: ReadonlyArray<ApplicationStatus> = ['viewed', 'interview', 'offer'];

export const FREE_TIER_LIMITS = {
  vercel: '100 GB bandwidth · 2 daily crons',
  render: '750 instance hours/month · sleeps after 15 min',
  supabase: '500 MB database · 1 GB storage · 50k MAU',
  gemini: '15 RPM · 1M tokens/day',
  groq: 'Free tier, rate-limited',
  resend: '100 emails/day · 3,000/month',
  githubActions: '2,000 min/month (private)',
} as const;

export const SCORE_BANDS: ReadonlyArray<{ min: number; label: string; tone: string }> = [
  { min: 85, label: 'Excellent', tone: 'text-emerald-600 dark:text-emerald-400' },
  { min: 70, label: 'Strong', tone: 'text-sky-600 dark:text-sky-400' },
  { min: 55, label: 'Fair', tone: 'text-amber-600 dark:text-amber-400' },
  { min: 0, label: 'Low', tone: 'text-muted-foreground' },
];
