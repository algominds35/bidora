import { defineConfig } from "drizzle-kit";

const raw = process.env.DATABASE_URL || "";
const isPostgres =
  raw.startsWith("postgres://") || raw.startsWith("postgresql://");
const sqliteUrl = isPostgres
  ? "./data/bidora.sqlite"
  : raw.replace(/^file:/, "") || "./data/bidora.sqlite";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: sqliteUrl,
  },
});
