import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is native; keep it external to the bundler
  serverExternalPackages: ["better-sqlite3"],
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
};

export default nextConfig;
