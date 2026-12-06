/**
 * Resolve a working Postgres URL for Neon / Vercel.
 *
 * Neon’s Vercel integration often writes fresh credentials to
 * DATABASE_URL_UNPOOLED / POSTGRES_URL / PG* while an older manual
 * DATABASE_URL (wrong password) remains on Production. We collect every
 * candidate, prefer pooled hosts, strip quotes, and cache the first URL
 * that successfully answers `select 1`.
 */

import { neon } from "@neondatabase/serverless";

function cleanEnv(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let s = raw.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  if (!(s.startsWith("postgres://") || s.startsWith("postgresql://"))) {
    return null;
  }
  return s;
}

function buildFromPgParts(pooled: boolean): string | null {
  const user = process.env.PGUSER?.trim();
  const password = process.env.PGPASSWORD ?? "";
  const database = process.env.PGDATABASE?.trim() || "neondb";
  const host = (
    pooled
      ? process.env.PGHOST || process.env.PGHOST_UNPOOLED
      : process.env.PGHOST_UNPOOLED || process.env.PGHOST
  )?.trim();
  if (!user || !host) return null;
  const encUser = encodeURIComponent(user);
  const encPass = encodeURIComponent(password);
  return `postgresql://${encUser}:${encPass}@${host}/${database}?sslmode=require`;
}

function isPooled(url: string): boolean {
  try {
    return new URL(url).hostname.includes("-pooler");
  } catch {
    return url.includes("-pooler");
  }
}

/** All configured Postgres URI candidates (deduped, pooled first). */
export function listPostgresUrlCandidates(): string[] {
  const raw = [
    cleanEnv(process.env.DATABASE_URL),
    cleanEnv(process.env.POSTGRES_URL),
    cleanEnv(process.env.POSTGRES_PRISMA_URL),
    buildFromPgParts(true),
    cleanEnv(process.env.DATABASE_URL_UNPOOLED),
    cleanEnv(process.env.POSTGRES_URL_NON_POOLING),
    buildFromPgParts(false),
  ].filter((u): u is string => Boolean(u));

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const u of raw) {
    if (seen.has(u)) continue;
    seen.add(u);
    unique.push(u);
  }

  return [
    ...unique.filter(isPooled),
    ...unique.filter((u) => !isPooled(u)),
  ];
}

/** Sync pick: pooled candidate if any, else first configured URL. */
export function resolvePostgresUrl(): string | null {
  const candidates = listPostgresUrlCandidates();
  return candidates[0] ?? null;
}

let cachedWorking: string | null | undefined;

/** Clear cached working URL (tests / after env changes in-process). */
export function clearPostgresUrlCache(): void {
  cachedWorking = undefined;
}

/** Remember a URL that already authenticated (e.g. Integrations probe). */
export function rememberWorkingPostgresUrl(url: string): void {
  cachedWorking = url;
}

/**
 * Probe candidates until one authenticates. Caches the winner for the
 * lifetime of the serverless isolate so Save/Pipeline/Sync share it.
 */
export async function resolveWorkingPostgresUrl(): Promise<string | null> {
  if (cachedWorking !== undefined) return cachedWorking;

  const candidates = listPostgresUrlCandidates();
  if (candidates.length === 0) {
    cachedWorking = null;
    return null;
  }

  let lastErr: string | null = null;
  for (const url of candidates) {
    try {
      const sql = neon(url);
      const rows = await sql`select 1::int as ok`;
      const ok =
        Array.isArray(rows) && Number((rows[0] as { ok?: number })?.ok) === 1;
      if (ok) {
        cachedWorking = url;
        return url;
      }
    } catch (err) {
      lastErr = err instanceof Error ? err.message : "probe failed";
    }
  }

  // Nothing authenticated — keep first candidate for error context, but do
  // not cache as "working" so a later env refresh in a new isolate can retry.
  if (lastErr) {
    console.error(
      "[bidora] no Postgres URL authenticated among",
      candidates.length,
      "candidates:",
      lastErr.slice(0, 160),
    );
  }
  return candidates[0] ?? null;
}

export function postgresHostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host || null;
  } catch {
    return null;
  }
}
