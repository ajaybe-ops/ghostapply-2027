import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'GhostApply 2027 — your job search on autopilot',
    template: '%s · GhostApply 2027',
  },
  description:
    'A $0/month, self-hosted job pipeline: scrape, score, tailor and apply — with human approval by default.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background">
        <Providers />
        {children}
      </body>
    </html>
  );
}
