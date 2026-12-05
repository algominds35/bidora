import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import type { SessionPayload } from "@/lib/auth/session";
import { resolveSqlitePath, runSqliteMigrate } from "./migrate";
import {
  ensureMinimalDemoSeed,
  reconcileSessionOrg,
} from "./vercel-bootstrap";
import * as schema from "./schema";

const driver = (process.env.DATABASE_DRIVER || "sqlite").toLowerCase();

if (driver === "postgres") {
  throw new Error(
    "DATABASE_DRIVER=postgres is not fully enabled in this build yet. " +
      "Leave DRIVER unset for Vercel /tmp SQLite bootstrap, or wait for the Postgres cutover PR.",
  );
}

if (driver !== "sqlite") {
  throw new Error(
    `DATABASE_DRIVER=${driver} is not supported. Use sqlite (default).`,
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

/** Heal JWT org/member rows missing on this instance's /tmp SQLite. */
export function reconcileDbSession(session: SessionPayload): void {
  reconcileSessionOrg(sqlite, session);
}

/** Re-run cold-start demo seed (idempotent) if demo user vanished from /tmp. */
export function ensureDemoReady(): void {
  ensureMinimalDemoSeed(sqlite);
}
