import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const driver = process.env.DATABASE_DRIVER || "sqlite";

if (driver !== "sqlite") {
  throw new Error(
    `DATABASE_DRIVER=${driver} is not available on this environment. ` +
      `Use DATABASE_DRIVER=sqlite for local Phase 1, or provision Postgres and switch the Drizzle dialect.`,
  );
}

function resolveSqlitePath(): string {
  const raw = process.env.DATABASE_URL || "file:./data/bidora.sqlite";
  const filePath = raw.startsWith("file:") ? raw.slice("file:".length) : raw;
  const absolute = path.isAbsolute(filePath)
    ? filePath
    : path.join(/*turbopackIgnore: true*/ process.cwd(), filePath);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  return absolute;
}

const sqlitePath = resolveSqlitePath();
const sqlite = new Database(sqlitePath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export type Db = typeof db;
export { schema, sqlitePath };
