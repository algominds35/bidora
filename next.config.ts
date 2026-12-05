import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / optional DB packages — keep external to the bundler
  serverExternalPackages: [
    "better-sqlite3",
    "@neondatabase/serverless",
    "@electric-sql/pglite",
  ],
  // Phase 1 is fully dynamic (auth cookies + SQLite). Disable experimental
  // cache components until route segment configs are audited.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Friendly aliases — label says "Alerts"/"Pipeline" but routes differ
    return [
      { source: "/alerts", destination: "/notifications", permanent: false },
      { source: "/alerts/:path*", destination: "/notifications", permanent: false },
      { source: "/pipeline", destination: "/opportunities", permanent: false },
      { source: "/pipeline/:path*", destination: "/opportunities", permanent: false },
      { source: "/dashboard", destination: "/overview", permanent: false },
      { source: "/jobs", destination: "/opportunities", permanent: false },
      { source: "/discover", destination: "/opportunities/discover", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self' https://api.stripe.com https://api.sam.gov https://api.openai.com https://api.resend.com",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
