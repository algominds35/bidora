import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { integrationStatus } from "@/lib/auth/config";
import { evaluateProductionGates } from "@/lib/auth/production";
import { getDatabaseRuntimeInfo } from "@/lib/db";
import {
  ensureNeonSchema,
  neonConfigured,
  probeNeonConnection,
} from "@/lib/db/neon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function IntegrationsPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const status = integrationStatus();
  const gates = evaluateProductionGates();
  const runtime = getDatabaseRuntimeInfo();

  let neonDetail =
    "Set DATABASE_URL=postgresql://… (Neon) in Vercel for durable production";
  let neonOk = false;
  if (neonConfigured()) {
    const probe = await probeNeonConnection();
    neonOk = probe.ok;
    neonDetail = probe.ok
      ? `${probe.detail} · ${probe.host || "host ok"} · ${probe.latencyMs}ms`
      : probe.detail;
    if (probe.ok) {
      const schema = await ensureNeonSchema();
      neonDetail += schema.ok
        ? ` · ${schema.detail}`
        : ` · schema: ${schema.detail}`;
    }
  }

  const rows = [
    {
      name: "Auth",
      detail:
        status.authMode === "local"
          ? "Local Dev Auth active — Supabase URL/anon key not set"
          : "Supabase Auth configured",
      ok: true,
      label: status.authMode === "local" ? "Local" : "Supabase",
    },
    {
      name: "Supabase",
      detail: status.supabase
        ? "NEXT_PUBLIC_SUPABASE_URL + ANON_KEY present"
        : "Not connected — using Local Dev Auth path",
      ok: status.supabase,
    },
    {
      name: "Stripe",
      detail: status.stripe
        ? "Publishable + secret keys present"
        : "Missing keys — billing Checkout blocked",
      ok: status.stripe,
    },
    {
      name: "SAM.gov",
      detail: status.samGov
        ? "SAM_GOV_API_KEY present — live Opportunities API sync enabled"
        : "Missing key — live ingest blocked; Discover shows labeled synthetic/manual only",
      ok: status.samGov,
    },
    {
      name: "Bidora Intelligence (OpenAI)",
      detail: status.ai
        ? "OPENAI_API_KEY or ANTHROPIC_API_KEY present — extraction, matching assist, and Intelligence chat enabled"
        : "No AI key — Bidora Intelligence uses heuristic extract + retrieval chat with citations",
      ok: status.ai,
    },
    {
      name: "Transactional email",
      detail: status.email
        ? "RESEND_API_KEY or SMTP credentials present"
        : "Not connected — invites/outbox record blocked status (never fakes delivery)",
      ok: status.email,
    },
    {
      name: "Database (query path)",
      detail: runtime.note,
      ok: true,
      label: runtime.queryDriver === "postgres" ? "Neon" : "SQLite",
    },
    {
      name: "Neon Postgres (durable)",
      detail:
        neonDetail +
        (runtime.queryDriver === "postgres"
          ? " · Discover/SAM sync reads+writes Neon"
          : " · Set DATABASE_DRIVER=postgres after DATABASE_URL to cut over Discover"),
      ok: neonOk,
      label: neonOk ? "Reachable" : neonConfigured() ? "Error" : "Setup needed",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
          Integrations
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--muted)]">
          Real connection states — no fake connected toggles. Production gates:{" "}
          <Badge variant={gates.level === "ready" ? "success" : "warn"}>
            {gates.level}
          </Badge>
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings">
          Firm
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/billing">
          Billing
        </Link>
        <Link className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]" href="/settings/integrations">
          Integrations
        </Link>
      </div>

      {neonConfigured() && !neonOk ? (
        <div
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-950"
          role="alert"
        >
          <strong>Neon login failed.</strong> {neonDetail}. Replace{" "}
          <code className="text-[12px]">DATABASE_URL</code> in Vercel with a fresh{" "}
          <strong>pooled</strong> URI from Neon (full string, no quotes), set{" "}
          <code className="text-[12px]">DATABASE_DRIVER=postgres</code>, then
          Redeploy Production. “DATABASE_URL configured” only means the URL is
          present — not that the password works.
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Production readiness</CardTitle>
          <CardDescription>
            Auth secret, Supabase (prod), and Neon durable DB. Secrets are set in
            Vercel — never paste values into chat.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {gates.checks.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0"
            >
              <p className="text-[13px] text-[var(--charcoal)]">{c.detail}</p>
              <Badge variant={c.ok ? "success" : "warn"}>
                {c.ok ? "ok" : "action"}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {rows.map((row) => (
          <Card key={row.name}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">{row.name}</CardTitle>
                <CardDescription>{row.detail}</CardDescription>
              </div>
              <Badge variant={row.ok ? "mint" : "warn"}>
                {row.label || (row.ok ? "Connected" : "Setup needed")}
              </Badge>
            </CardHeader>
            <CardContent />
          </Card>
        ))}
      </div>
    </div>
  );
}
