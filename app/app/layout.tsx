import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';
import { Providers } from '@/components/providers';

const instrument = localFont({
  src: [
    { path: './fonts/instrument-serif-regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-instrument',
  display: 'swap',
  fallback: ['Iowan Old Style', 'Georgia', 'serif'],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: 'GhostApply 2027 — your job search, on autopilot',
    template: '%s · GhostApply 2027',
  },
  description:
    'A zero-cost, self-hosted job pipeline: scrape six free boards, score every role against your resume, draft honest applications and submit only what you approve.',
  applicationName: 'GhostApply 2027',
  authors: [{ name: 'GhostApply contributors' }],
  keywords: [
    'job search automation',
    'self-hosted',
    'Next.js',
    'FastAPI',
    'Supabase',
    'pgvector',
    'open source',
  ],
  openGraph: {
    type: 'website',
    siteName: 'GhostApply 2027',
    title: 'GhostApply 2027 — your job search, on autopilot',
    description:
      'Scrape, score, tailor and apply from one self-hosted dashboard. Every provider has a permanent free tier. Human approval by default.',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GhostApply 2027',
    description: 'A zero-cost, self-hosted job application pipeline. Human approval by default.',
  },
  // The app is a private workspace; only the landing page opts back in.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f9f8f4' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0b0a' },
  ],
};

// Runs before first paint so a saved dark preference never flashes light.
const themeScript = `(function(){try{var t=localStorage.getItem('ghostapply-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} ${instrument.variable}`}
    >
      <body className="min-h-screen bg-background font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
        >
          Skip to content
        </a>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Providers />
        {children}
      </body>
    </html>
  );
}
