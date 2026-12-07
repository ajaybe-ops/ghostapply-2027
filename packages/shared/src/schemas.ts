import { z } from 'zod';
import { ALL_APPLICATION_STATUSES, DEFAULT_DAILY_LIMIT } from './constants';

export const senioritySchema = z.enum(['intern', 'junior', 'mid', 'senior', 'lead', 'any']);

export const preferencesSchema = z.object({
  roles: z.array(z.string().trim().min(1)).max(20).default([]),
  locations: z.array(z.string().trim().min(1)).max(20).default([]),
  remote_only: z.boolean().default(true),
  salary_min: z.number().int().nonnegative().nullable().default(null),
  seniority: senioritySchema.default('any'),
  keywords: z.array(z.string().trim().min(1)).max(40).default([]),
  excluded_companies: z.array(z.string().trim().min(1)).max(50).default([]),
  human_approval: z.boolean().default(true),
  daily_limit: z.number().int().min(1).max(DEFAULT_DAILY_LIMIT).default(DEFAULT_DAILY_LIMIT),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().max(120).optional(),
  headline: z.string().trim().max(160).optional(),
  location: z.string().trim().max(120).optional(),
  timezone: z.string().trim().max(64).optional(),
  preferences: preferencesSchema.optional(),
  onboarding_complete: z.boolean().optional(),
});

/**
 * Query strings arrive as text. `z.coerce.boolean()` would treat "false" as
 * truthy, so parse the common spellings explicitly.
 */
const queryBoolean = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalised = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalised)) return true;
    if (['false', '0', 'no', 'off', ''].includes(normalised)) return false;
  }
  return value;
}, z.boolean());

export const jobQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  remote: queryBoolean.optional(),
  source: z.string().trim().max(40).optional(),
  min_score: z.coerce.number().min(0).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const matchRequestSchema = z.object({
  limit: z.number().int().min(1).max(500).optional(),
  rescore: z.boolean().optional(),
});

export const generateRequestSchema = z.object({
  match_id: z.string().uuid(),
});

export const applyRequestSchema = z.object({
  application_id: z.string().uuid(),
  /** Explicit human confirmation. Required when HUMAN_APPROVAL_MODE=true. */
  confirm: z.boolean().default(false),
});

export const statusUpdateSchema = z.object({
  status: z.enum(ALL_APPLICATION_STATUSES as [string, ...string[]]),
  note: z.string().trim().max(500).optional(),
});

export const resumeParseSchema = z.object({
  text: z.string().min(50, 'Resume text is too short to parse'),
  filename: z.string().max(255).optional(),
});

export type PreferencesInput = z.infer<typeof preferencesSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type JobQueryInput = z.infer<typeof jobQuerySchema>;
export type ApplyRequestInput = z.infer<typeof applyRequestSchema>;
