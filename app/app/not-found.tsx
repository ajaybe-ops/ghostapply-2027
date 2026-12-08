import Link from 'next/link';
import { ArrowLeft, Ghost } from 'lucide-react';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div
        className="pointer-events-none absolute inset-0 grid-lines mask-fade-b opacity-60"
        aria-hidden
      />
      <div className="relative flex flex-col items-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground">
          <Ghost className="h-5 w-5" />
        </span>
        <p className="eyebrow mt-7">404 · nothing here</p>
        <h1 className="mt-3 font-display text-4xl leading-none tracking-tight sm:text-5xl">
          The ghost checked twice.
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
          That route does not exist. It may have been moved, renamed, or never made it out of the
          pipeline.
        </p>
        <div className="mt-7 flex gap-2">
          <Link href="/dashboard">
            <Button variant="accent" className="gap-2">
              Back to dashboard
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
