/**
 * Production readiness checks for auth + database.
 * Never logs secret values — only presence / shape.
 */
import { neonConfigured } from "@/lib/db/neon";

export type ProductionGate = {
  ok: boolean;
  level: "ready" | "degraded" | "blocked";
  checks: Array<{
    id: string;
    ok: boolean;
    detail: string;
  }>;
};

function isProdRuntime() {
  return (
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production" ||
    process.env.BIDORA_REQUIRE_PROD_SECRETS === "1"
  );
}

export function evaluateProductionGates(): ProductionGate {
  const checks: ProductionGate["checks"] = [];
  const prod = isProdRuntime();

  const authSecret = process.env.AUTH_SECRET?.trim() || "";
  const authSecretOk =
    authSecret.length >= 32 &&
    authSecret !== "bidora-local-dev-secret-change-me-32c" &&
    !authSecret.startsWith("change-me");
  checks.push({
    id: "auth_secret",
    ok: !prod || authSecretOk,
    detail: authSecretOk
      ? "AUTH_SECRET present (≥32 chars, non-default)"
      : prod
        ? "AUTH_SECRET missing or still a default — sessions are insecure in production"
        : "Local fallback AUTH_SECRET allowed outside production",
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const supabaseReady = Boolean(supabaseUrl && supabaseAnon);
  checks.push({
    id: "auth_provider",
    ok: !prod || supabaseReady,
    detail: supabaseReady
      ? "Supabase Auth configured"
      : prod
        ? "Supabase Auth not configured — Local Dev Auth must not be the only production path"
        : "Local Dev Auth active (Supabase optional)",
  });

  const driver = (process.env.DATABASE_DRIVER || "sqlite").toLowerCase();
  const durableDb = driver === "postgres" && neonConfigured();
  checks.push({
    id: "database",
    ok: !prod || durableDb,
    detail: durableDb
      ? "Postgres URL configured (DATABASE_URL or Neon integration vars) — confirm Neon row says Reachable"
      : prod
        ? "Production still on SQLite/tmp — configure DATABASE_DRIVER=postgres + DATABASE_URL for durable multi-instance data"
        : `Local driver=${driver || "sqlite"}`,
  });

  const sam = Boolean(process.env.SAM_GOV_API_KEY?.trim());
  checks.push({
    id: "sam_gov",
    ok: true,
    detail: sam
      ? "SAM_GOV_API_KEY present — live Discover sync enabled"
      : "SAM_GOV_API_KEY missing — live federal ingest blocked (demo/manual still labeled)",
  });

  const openai = Boolean(process.env.OPENAI_API_KEY?.trim());
  const anthropicOnly =
    !openai && Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  checks.push({
    id: "ai",
    ok: true,
    detail: openai
      ? "OPENAI_API_KEY present — Bidora Intelligence live extract enabled"
      : anthropicOnly
        ? "ANTHROPIC_API_KEY present but unused for extract — set OPENAI_API_KEY for live analysis"
        : "No OPENAI_API_KEY — heuristic/retrieval-only paths",
  });

  const blocked = checks.some((c) => !c.ok && (c.id === "auth_secret"));
  const degraded = checks.some((c) => !c.ok);
  return {
    ok: !blocked,
    level: blocked ? "blocked" : degraded ? "degraded" : "ready",
    checks,
  };
}
