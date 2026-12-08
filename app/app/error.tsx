'use client';

import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the digest so it can be matched against worker logs.
    console.error('Unhandled UI error', error);
  }, [error]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div
        className="pointer-events-none absolute inset-0 grid-lines mask-fade-b opacity-60"
        aria-hidden
      />
      <div className="relative">
        <p className="eyebrow">Error · something broke</p>
        <h1 className="mt-3 font-display text-4xl leading-none tracking-tight sm:text-5xl">
          The ghost tripped.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
          {error.message || 'An unexpected error occurred while rendering this page.'}
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">
            digest {error.digest}
          </p>
        ) : null}
        <Button variant="accent" size="lg" className="mt-7 gap-2" onClick={reset}>
          <RotateCcw className="h-4 w-4" /> Try again
        </Button>
      </div>
    </div>
  );
}
