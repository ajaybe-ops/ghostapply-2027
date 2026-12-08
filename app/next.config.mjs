/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV !== 'production';

/**
 * Content-Security-Policy.
 *
 * Next.js App Router streams route data through inline <script> tags, so a
 * nonce-less deployment needs `'unsafe-inline'` for scripts. Everything else is
 * locked down: no framing, no plugins, and connections only to Supabase and
 * Vercel's own telemetry host.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "manifest-src 'self'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.supabase.in https://*.vercel-insights.com",
  "worker-src 'self' blob:",
  isDev ? null : 'upgrade-insecure-requests',
]
  .filter(Boolean)
  .join('; ');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@ghostapply/shared'],
  // Dev-only origins that may request /_next/* assets. LAN addresses are
  // allowed automatically because the request host is added to the list.
  allowedDevOrigins: ['ghostapply.local', '*.trycloudflare.com'],
  experimental: {
    // These are Node-only libraries; keep them out of the server bundle.
    serverComponentsExternalPackages: ['pdf-parse', 'mammoth'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
