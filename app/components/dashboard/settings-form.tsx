'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Mail, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import {
  DEFAULT_PREFERENCES,
  SENIORITY_OPTIONS,
  type Profile,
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

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 40);
}

export function SettingsForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const initial = { ...DEFAULT_PREFERENCES, ...(profile.preferences ?? {}) } as UserPreferences;

  const [fullName, setFullName] = useState(profile.full_name ?? '');
  const [headline, setHeadline] = useState(profile.headline ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [roles, setRoles] = useState((initial.roles ?? []).join(', '));
  const [locations, setLocations] = useState((initial.locations ?? []).join(', '));
  const [keywords, setKeywords] = useState((initial.keywords ?? []).join(', '));
  const [excluded, setExcluded] = useState((initial.excluded_companies ?? []).join(', '));
  const [seniority, setSeniority] = useState<Seniority>(initial.seniority);
  const [remoteOnly, setRemoteOnly] = useState(initial.remote_only);
  const [approval, setApproval] = useState(initial.human_approval);
  const [salary, setSalary] = useState(initial.salary_min ?? '');
  const [dailyLimit, setDailyLimit] = useState(initial.daily_limit);
  const [busy, setBusy] = useState(false);
  const [digestBusy, setDigestBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  async function save() {
    setBusy(true);
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          headline: headline.trim(),
          location: location.trim(),
          preferences: {
            roles: splitList(roles),
            locations: splitList(locations),
            keywords: splitList(keywords),
            excluded_companies: splitList(excluded),
            seniority,
            remote_only: remoteOnly,
            human_approval: approval,
            salary_min: salary === '' ? null : Number(salary),
            daily_limit: Math.min(30, Math.max(1, Number(dailyLimit) || 1)),
          },
        }),
      });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Could not save');
      toast.success('Settings saved');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  async function uploadResume(file: File) {
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/resume/parse', { method: 'POST', body: form });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Upload failed');
      toast.success('New primary resume saved');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function sendDigest() {
    setDigestBusy(true);
    try {
      const response = await fetch('/api/digest', { method: 'POST' });
      const payload = (await response.json()) as {
        ok: boolean;
        data?: { sent: boolean; to: string | null };
        error?: string;
      };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Digest failed');
      if (payload.data?.sent) toast.success(`Digest sent to ${payload.data.to}`);
      else toast.error('Digest not sent — check RESEND_API_KEY or SMTP settings');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Digest failed');
    } finally {
      setDigestBusy(false);
    }
  }

  async function deleteAccount() {
    if (confirmText !== 'DELETE') {
      toast.error('Type DELETE to confirm');
      return;
    }
    setDeleting(true);
    try {
      const response = await fetch('/api/gdpr/delete', { method: 'POST' });
      const payload = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Delete failed');
      toast.success('Account and all data deleted');
      window.location.href = '/';
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Delete failed');
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-normal">Profile</CardTitle>
          <CardDescription>Shown on generated applications and used to fill forms.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="headline">Headline</Label>
            <Input
              id="headline"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={profile.email} disabled />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-normal">Matching preferences</CardTitle>
          <CardDescription>These become the filter passed to the scorer.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="roles">Target roles</Label>
              <Input id="roles" value={roles} onChange={(event) => setRoles(event.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="locations">Locations</Label>
              <Input
                id="locations"
                value={locations}
                onChange={(event) => setLocations(event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="keywords">Keywords</Label>
              <Input
                id="keywords"
                value={keywords}
                onChange={(event) => setKeywords(event.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="excluded">Excluded companies</Label>
              <Input
                id="excluded"
                value={excluded}
                onChange={(event) => setExcluded(event.target.value)}
                placeholder="Companies you never want to see"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seniority">Seniority</Label>
              <Select
                id="seniority"
                value={seniority}
                onChange={(event) => setSeniority(event.target.value as Seniority)}
              >
                {SENIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salary_min">Minimum salary</Label>
              <Input
                id="salary_min"
                type="number"
                min={0}
                value={salary}
                onChange={(event) =>
                  setSalary(event.target.value === '' ? '' : Number(event.target.value))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="daily_limit">Daily application cap</Label>
              <Input
                id="daily_limit"
                type="number"
                min={1}
                max={30}
                value={dailyLimit}
                onChange={(event) => setDailyLimit(Number(event.target.value) || 1)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Remote only</p>
                <p className="text-xs text-muted-foreground">Exclude on-site roles.</p>
              </div>
              <Switch checked={remoteOnly} onCheckedChange={setRemoteOnly} label="Remote only" />
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3">
              <div>
                <p className="text-sm font-medium">Require my approval</p>
                <p className="text-xs text-muted-foreground">
                  Drafts stay pending until you click Approve.
                </p>
              </div>
              <Switch checked={approval} onCheckedChange={setApproval} label="Require approval" />
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="accent" onClick={save} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save changes
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl font-normal">Resume</CardTitle>
          <CardDescription>
            Uploading a new resume replaces the primary one and clears the old embedding.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadResume(file);
            }}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
            <UploadCloud className="h-4 w-4" /> Upload new resume
          </Button>
          <Button variant="secondary" onClick={sendDigest} disabled={digestBusy}>
            {digestBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Email me a digest now
          </Button>
        </CardContent>
      </Card>

      <Card className="border-rose-500/25">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-display text-xl font-normal text-rose-700 dark:text-rose-400">
            <ShieldAlert className="h-4 w-4" /> Danger zone
          </CardTitle>
          <CardDescription>
            GDPR article 17: permanently delete your account, resume, applications, events and
            stored files. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="confirm">Type DELETE to confirm</Label>
              <Input
                id="confirm"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder="DELETE"
              />
            </div>
            <Button variant="destructive" onClick={deleteAccount} disabled={deleting}>
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete everything
            </Button>
          </div>
          <Alert title="What gets deleted" tone="danger">
            <p>
              Auth user, profile, resumes, matches, applications, events, emails, encrypted portal
              credentials and every file in the storage bucket under your user id.
            </p>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}

export function IntegrationsCard({
  health,
}: {
  health: {
    ai: { gemini: boolean; groq: boolean; ollama: boolean };
    email: { resend: boolean; smtp: boolean };
  };
}) {
  const rows = [
    { label: 'Gemini', ok: health.ai.gemini },
    { label: 'Groq', ok: health.ai.groq },
    { label: 'Ollama (local)', ok: health.ai.ollama },
    { label: 'Resend', ok: health.email.resend },
    { label: 'SMTP / IMAP', ok: health.email.smtp },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl font-normal">Integrations</CardTitle>
        <CardDescription>
          Keys are read from the server environment, never the browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {rows.map((row) => (
          <Badge key={row.label} tone={row.ok ? 'success' : 'outline'}>
            {row.label}: {row.ok ? 'configured' : 'not configured'}
          </Badge>
        ))}
      </CardContent>
    </Card>
  );
}
