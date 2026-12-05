import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { integrationStatus } from "@/lib/auth/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function IntegrationsPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const status = integrationStatus();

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
      name: "AI extraction / assistant",
      detail: status.ai
        ? "OPENAI_API_KEY or ANTHROPIC_API_KEY present"
        : "No AI key — assistant uses retrieval answers with citations; ingest stays heuristic",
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
      name: "Database",
      detail:
        "SQLite local fallback (Docker/Postgres unavailable on this VM). Schema mirrors DATABASE_SCHEMA.md.",
      ok: true,
      label: "SQLite",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Integrations
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Real connection states — no fake connected toggles.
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
