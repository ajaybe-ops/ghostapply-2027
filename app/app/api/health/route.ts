import { ok } from '@/lib/api';
import { workerHealth } from '@/lib/worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const required = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'WORKER_SHARED_SECRET',
    'CRON_SECRET',
  ];
  const missing = required.filter((name) => !process.env[name]);
  const worker = await workerHealth();

  return ok({
    ok: missing.length === 0 && worker.ok,
    missing,
    worker,
    ai: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      ollama: process.env.OLLAMA_ENABLED === 'true',
    },
    email: {
      resend: Boolean(process.env.RESEND_API_KEY),
      smtp: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
    },
  });
}
