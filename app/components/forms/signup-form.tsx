'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Loader2, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/config';
import { Alert, Button, Input, Label } from '@/components/ui';

export function SignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const configured = isSupabaseConfigured();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured) {
      toast.error('Supabase is not configured yet. Run `pnpm setup:env`, then restart.');
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/callback`,
        },
      });
      if (error) throw error;
      if (data.session) {
        router.push('/dashboard/onboarding');
        router.refresh();
      } else {
        setSent(true);
        toast.success('Check your inbox to confirm the account');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sign up failed');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="h-5 w-5" />
        </span>
        <h2 className="mt-6 font-display text-3xl leading-tight tracking-tight">Check your inbox.</h2>
        <p className="mx-auto mt-3 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
          We sent a confirmation link to <strong className="font-medium text-foreground">{email}</strong>.
          Open it, then sign in to start onboarding.
        </p>
        <Link href="/login" className="mt-8 inline-block">
          <Button variant="accent" size="lg" className="gap-2">
            Go to sign in <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">Create account</p>
      <h2 className="mt-3 font-display text-4xl leading-none tracking-tight">
        Start the pipeline.
      </h2>
      <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
        Free forever. One resume upload unlocks the whole loop.
      </p>

      {!configured ? (
        <div className="mt-6">
          <Alert title="Supabase is not configured" tone="warning">
            Run{' '}
            <code className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px] dark:bg-white/10">
              pnpm setup:env
            </code>
            , add your project URL and keys, then restart the dev server. The README quick start
            walks through it.
          </Alert>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-7 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            required
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Ada Lovelace"
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="h-11"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <span className="text-[11px] text-muted-foreground">Minimum 8 characters</span>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11"
          />
        </div>
        <Button
          type="submit"
          variant="accent"
          size="lg"
          className="mt-1 w-full gap-2"
          disabled={busy || !configured}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Create account
          {!busy ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          No card, no trial. Your data lands in your own Supabase project.
        </p>
      </form>

      <div className="mt-7 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          already set up
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <p className="mt-5 text-center text-[13px] text-muted-foreground">
        Already registered?{' '}
        <Link href="/login" className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
          Sign in
        </Link>
      </p>
    </div>
  );
}
