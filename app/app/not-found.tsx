import Link from 'next/link';
import { Ghost } from 'lucide-react';
import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary text-primary-foreground">
        <Ghost className="h-6 w-6" />
      </span>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          That route does not exist. The ghost checked twice.
        </p>
      </div>
      <Link href="/dashboard">
        <Button>Back to dashboard</Button>
      </Link>
    </div>
  );
}
