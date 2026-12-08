'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileText, Loader2, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import {
  DEFAULT_PREFERENCES,
  SENIORITY_OPTIONS,
  type ParsedResume,
  type Seniority,
  type UserPreferences,
} from '@ghostapply/shared';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Switch,
} from '@/components/ui';

type Step = 1 | 2 | 3;

interface ResumeState {
  id: string;
  filename: string;
  parsed: ParsedResume;
  parser: 'worker' | 'local';
}

const STEPS = ['Resume', 'Preferences', 'Ready'] as const;

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 40);
}

export function OnboardingWizard({
  initialName,
  initialPreferences,
  hasResume,
}: {
  initialName: string | null;
  initialPreferences: UserPreferences;
  hasResume: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>(hasResume ? 2 : 1);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [resume, setResume] = useState<ResumeState | null>(null);
  const [fullName, setFullName] = useState(initialName ?? '');
  const [prefs, setPrefs] = useState<UserPreferences>({
    ...DEFAULT_PREFERENCES,
    ...initialPreferences,
  });
  const [roles, setRoles] = useState((initialPreferences.roles ?? []).join(', '));
  const [locations, setLocations] = useState((initialPreferences.locations ?? []).join(', '));
  const [keywords, setKeywords] = useState((initialPreferences.keywords ?? []).join(', '));

  useEffect(() => {
    const input = inputRef.current;
    return () => {
      if (input) input.value = '';
    };
  }, []);

  const upload = useCallback(
    async (file: File) => {
      if (!/\.(pdf|docx)$/i.test(file.name)) {
        toast.error('Upload a PDF or DOCX resume');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Resume must be smaller than 5 MB');
        return;
      }
      setBusy(true);
      try {
        const form = new FormData();
        form.append('file', file);
        const response = await fetch('/api/resume/parse', { method: 'POST', body: form });
        const payload = (await response.json()) as {
          ok: boolean;
          data?: {
            resume_id: string;
            parsed: ParsedResume;
            parser?: 'worker' | 'local';
          };
          error?: string;
        };
        if (!response.ok || !payload.ok || !payload.data) {
          throw new Error(payload.error ?? 'Upload failed');
        }
        const parser = payload.data.parser ?? 'worker';
        setResume({
          id: payload.data.resume_id,
          filename: file.name,
          parsed: payload.data.parsed,
          parser,
        });
        if (!fullName && payload.data.parsed.name) setFullName(payload.data.parsed.name);
        toast.success(parser === 'local' ? 'Resume read with basic extraction' : 'Resume parsed');
        setStep(2);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Upload failed');
      } finally {
        setBusy(false);
      }
    },
    [fullName],
  );

  async function finish() {
    setBusy(true);
    try {
      const body = {
        full_name: fullName.trim() || undefined,
        preferences: {
          ...prefs,
          roles: splitList(roles),
          locations: splitList(locations),
          keywords: splitList(keywords),
        },
        onboarding_complete: true,
      };
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Could not save');
      toast.success('Onboarding complete');
      router.push('/dashboard');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save preferences');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Setup · 3 steps</p>
        <h1 className="mt-2.5 font-display text-4xl leading-none tracking-tight sm:text-5xl">
          Let&apos;s get you set up.
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
          Three short steps. Nothing is submitted anywhere without your approval.
        </p>
      </header>

      <div className="flex items-start gap-2">
        {STEPS.map((label, index) => (
          <div key={label} className="flex-1">
            <div
              className={`h-1 rounded-full transition-colors duration-300 ${
                index + 1 <= step ? 'bg-accent-strong' : 'bg-border'
              }`}
            />
            <p
              className={`mt-2 font-mono text-[9px] uppercase tracking-[0.14em] ${
                index + 1 <= step ? 'text-foreground' : 'text-muted-foreground/70'
              }`}
            >
              0{index + 1} · {label}
            </p>
          </div>
        ))}
      </div>

      {step === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Upload your resume</CardTitle>
            <CardDescription>
              PDF or DOCX, up to 5 MB. Text is extracted in the app, then parsed into structured
              facts — with a conservative local fallback if the full parser is offline.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const file = event.dataTransfer.files?.[0];
                if (file) void upload(file);
              }}
              className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                dragging
                  ? 'border-accent-strong bg-accent/40'
                  : 'border-border hover:border-accent-strong/50 hover:bg-muted/40'
              }`}
            >
              {busy ? (
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              ) : (
                <UploadCloud className="h-8 w-8 text-primary" />
              )}
              <div>
                <p className="font-medium">
                  {busy ? 'Parsing your resume…' : 'Drop your resume here, or click to browse'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Scanned image-only PDFs cannot be read.
                </p>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void upload(file);
                }}
              />
            </div>
            <Alert title="Facts only">
              The parser never invents employers, degrees or metrics. If extraction fails, the
              deterministic fallback uses the raw text as-is.
            </Alert>
          </CardContent>
        </Card>
      ) : null}

      {step === 2 ? (
        <>
          {resume ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" /> {resume.filename}
                </CardTitle>
                <CardDescription>
                  {resume.parsed.experience.length} role(s) · {resume.parsed.skills.length} skills
                  detected
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {resume.parsed.skills.slice(0, 14).map((skill) => (
                    <Badge key={skill} tone="info">
                      {skill}
                    </Badge>
                  ))}
                </div>
                {resume.parsed.experience.slice(0, 3).map((role) => (
                  <div key={`${role.company}-${role.title}`} className="text-sm">
                    <span className="font-medium">{role.title}</span>
                    <span className="text-muted-foreground"> · {role.company}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {resume?.parser === 'local' ? (
            <Alert title="Basic extraction" tone="warning">
              The full parser is offline, so only contact details and skills written on your resume
              were lifted. No roles, employers or dates were invented — add target roles below so
              matching still has useful signal.
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>What should we look for?</CardTitle>
              <CardDescription>
                Seeded from your resume where possible. Comma-separate multiple values.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Your name</Label>
                  <Input
                    id="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seniority">Seniority</Label>
                  <Select
                    id="seniority"
                    value={prefs.seniority}
                    onChange={(event) =>
                      setPrefs({ ...prefs, seniority: event.target.value as Seniority })
                    }
                  >
                    {SENIORITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="roles">Target roles</Label>
                  <Input
                    id="roles"
                    value={roles}
                    onChange={(event) => setRoles(event.target.value)}
                    placeholder="Backend Engineer, Platform Engineer, Python Developer"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="locations">Locations</Label>
                  <Input
                    id="locations"
                    value={locations}
                    onChange={(event) => setLocations(event.target.value)}
                    placeholder="Remote, London, Berlin"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="keywords">Extra keywords</Label>
                  <Input
                    id="keywords"
                    value={keywords}
                    onChange={(event) => setKeywords(event.target.value)}
                    placeholder="FastAPI, Postgres, AWS"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="salary">Minimum salary (annual)</Label>
                  <Input
                    id="salary"
                    type="number"
                    min={0}
                    step={1000}
                    value={prefs.salary_min ?? ''}
                    onChange={(event) =>
                      setPrefs({
                        ...prefs,
                        salary_min: event.target.value ? Number(event.target.value) : null,
                      })
                    }
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="daily">Daily application cap</Label>
                  <Input
                    id="daily"
                    type="number"
                    min={1}
                    max={30}
                    value={prefs.daily_limit}
                    onChange={(event) =>
                      setPrefs({ ...prefs, daily_limit: Number(event.target.value) || 1 })
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Remote only</p>
                    <p className="text-xs text-muted-foreground">
                      Hide on-site roles from matches.
                    </p>
                  </div>
                  <Switch
                    checked={prefs.remote_only}
                    onCheckedChange={(value) => setPrefs({ ...prefs, remote_only: value })}
                    label="Remote only"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Require my approval</p>
                    <p className="text-xs text-muted-foreground">
                      Recommended. Tier C browser submissions always need a click.
                    </p>
                  </div>
                  <Switch
                    checked={prefs.human_approval}
                    onCheckedChange={(value) => setPrefs({ ...prefs, human_approval: value })}
                    label="Require approval"
                  />
                </div>
              </div>

              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button variant="accent" onClick={() => setStep(3)}>
                  Continue
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}

      {step === 3 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Ready to run
            </CardTitle>
            <CardDescription>
              The GitHub Actions cron scrapes every six hours, scores new roles, and emails a
              digest.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 text-sm">
              {[
                'Resume uploaded and parsed',
                `${splitList(roles).length || 'No'} target role(s), ${splitList(keywords).length} keyword(s)`,
                `Daily cap: ${prefs.daily_limit} application(s)`,
                prefs.human_approval
                  ? 'Human approval required before submitting'
                  : 'Auto-submit enabled',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> {item}
                </li>
              ))}
            </ul>
            <Alert title="What happens next" tone="info">
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" /> Nothing is submitted until you approve a
                draft. Dry-run mode is on by default.
              </p>
            </Alert>
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button variant="accent" onClick={finish} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Enter dashboard
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
