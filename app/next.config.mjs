/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@ghostapply/shared'],
  // Dev-only origins that may request /_next/* assets. LAN addresses are
  // allowed automatically because the request host is added to the list.
  // Without this, Next 14 warns and later majors block the request outright.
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
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
