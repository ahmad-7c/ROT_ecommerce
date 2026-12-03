import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

// SPEC §10.5. 'unsafe-inline' for scripts is required by Next's inline
// bootstrap without nonces; tightening with nonces is a documented follow-up.
const csp = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
];

const nextConfig: NextConfig = {
  // Every page here is per-user or per-token; nothing benefits from
  // prerendering, so we keep the simpler fully-dynamic model.
  cacheComponents: false,
  poweredByHeader: false,
  // Dev-only request/Server Function logs would print confirmation tokens
  // (in /c/<token> URLs and action arguments). Keep them out (SPEC §10.7).
  logging: {
    incomingRequests: { ignore: [/^\/c\//] },
    serverFunctions: false,
  },
  experimental: {
    // CSV imports are up to 5 MB (SPEC §9.2) plus multipart overhead.
    serverActions: { bodySizeLimit: '6mb' },
    // Builds with a reused cache shipped old theme colours (seen locally and on Vercel) after
    // globals.css changed. A full build takes about 30 s, so skip the cache.
    turbopackFileSystemCacheForBuild: false,
  },
  serverExternalPackages: ['@node-rs/argon2', 'pino'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/dashboard/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      {
        source: '/c/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};

export default nextConfig;
