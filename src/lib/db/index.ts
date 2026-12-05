import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { SessionPayload } from "@/lib/auth/session";
import { resolveSqlitePath, runSqliteMigrate } from "./migrate";
import {
  ensureMinimalDemoSeed,
  reconcileSessionOrg,
} from "./vercel-bootstrap";
import {
  neonConfigured,
  prefersPostgresDriver,
} from "./neon";
import * as schema from "./schema";

const driver = (process.env.DATABASE_DRIVER || "sqlite").toLowerCase();

/**
 * Runtime query client remains sync SQLite (drizzle better-sqlite3).
 * Neon/Postgres is preferred for durable Production: set DATABASE_URL to a
 * Neon postgresql:// URI and DATABASE_DRIVER=postgres. Schema bootstrap +
 * connectivity probe live in ./neon.ts; full async query cutover follows.
 */
if (driver === "postgres" && !neonConfigured()) {
  throw new Error(
    "DATABASE_DRIVER=postgres requires DATABASE_URL=postgresql://… (Neon pooled URI preferred). " +
      "See DEPLOYMENT.md § Vercel secrets.",
  );
}

if (driver !== "sqlite" && driver !== "postgres") {
  throw new Error(
    `DATABASE_DRIVER=${driver} is not supported. Use sqlite (default) or postgres (Neon).`,
  );
}

const sqlitePath = resolveSqlitePath();

// Idempotent schema + cold-start bootstrap (needed on Vercel /tmp)
runSqliteMigrate(sqlitePath);

const sqlite = new Database(sqlitePath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

ensureMinimalDemoSeed(sqlite);

export const db = drizzle(sqlite, { schema });
export type Db = typeof db;
export { schema, sqlitePath };

export function getDatabaseRuntimeInfo() {
  const neonPreferred = prefersPostgresDriver() && neonConfigured();
  return {
    queryDriver: neonPreferred ? ("postgres" as const) : ("sqlite" as const),
    preferredDriver: prefersPostgresDriver()
      ? ("postgres" as const)
      : ("sqlite" as const),
    neonConfigured: neonConfigured(),
    sqlitePath,
    note: neonPreferred
      ? "Neon durable for Discover/SAM sync opportunities; other modules still use SQLite until full cutover."
      : prefersPostgresDriver()
        ? "DATABASE_DRIVER=postgres set but DATABASE_URL is missing or not postgresql:// — still on SQLite /tmp."
        : "SQLite query path (local or Vercel /tmp). Set Neon DATABASE_URL + DATABASE_DRIVER=postgres for durable Discover.",
  };
}

/** Heal JWT org/member rows missing on this instance's /tmp SQLite. */
export function reconcileDbSession(session: SessionPayload): void {
  reconcileSessionOrg(sqlite, session);
}

/** Re-run cold-start demo seed (idempotent) if demo user vanished from /tmp. */
export function ensureDemoReady(): void {
  ensureMinimalDemoSeed(sqlite);
}
