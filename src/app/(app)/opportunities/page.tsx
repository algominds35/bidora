import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  Briefcase,
  Compass,
  Plus,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import {
  listPipelineOpportunitiesDurable,
  stageCounts,
} from "@/lib/queries/opportunities";
import { ensureDefaultPipelineStages } from "@/lib/collaboration/stages";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { PipelineKanban } from "@/components/opportunities/pipeline-kanban";
import { PipelineToolbar } from "@/components/opportunities/pipeline-toolbar";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/ui/kpi-card";
import { samGovConfigured } from "@/lib/auth/config";
import { eligibilityFailCountsByOpportunity } from "@/lib/queries/library";
import { db } from "@/lib/db";
import { orgMembers, users } from "@/lib/db/schema";
import { neonConfigured, probeNeonConnection } from "@/lib/db/neon";
import { neonOpportunitiesEnabled } from "@/lib/db/neon-opportunities";

async function PipelineBody({
  view,
  q,
}: {
  view: string;
  q?: string;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stages = ensureDefaultPipelineStages(session.orgId);
  const activeStages = stages
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => ({ key: s.stageKey, label: s.label }));

  let neonProbeDetail: string | null = null;
  if (neonConfigured()) {
    try {
      const probe = await probeNeonConnection();
      if (!probe.ok) neonProbeDetail = probe.detail;
    } catch (err) {
      neonProbeDetail =
        err instanceof Error ? err.message.slice(0, 160) : "Neon probe failed";
    }
  }

  let rows = await listPipelineOpportunitiesDurable(session.orgId);
  const query = (q || "").trim().toLowerCase();
  if (query) {
    rows = rows.filter((r) => {
      const hay = `${r.title} ${r.agency || ""} ${r.location || ""}`.toLowerCase();
      return hay.includes(query);
    });
  }
  // Prefer counts from the same durable rows Pipeline renders (Neon when active).
  const counts: Record<string, number> = {};
  for (const r of rows) {
    counts[r.stage] = (counts[r.stage] || 0) + 1;
  }
  // Keep SQLite stageCounts as a soft fallback only when durable returned nothing
  // but local mirror still has rows (rare mid-cutover).
  if (rows.length === 0) {
    Object.assign(counts, stageCounts(session.orgId));
  }

  const members = db
    .select({
      id: orgMembers.id,
      fullName: users.fullName,
    })
    .from(orgMembers)
    .innerJoin(users, eq(users.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, session.orgId))
    .all();
  const memberName = Object.fromEntries(members.map((m) => [m.id, m.fullName]));
  let failCounts: Record<string, number> = {};
  try {
    failCounts = eligibilityFailCountsByOpportunity(session.orgId);
  } catch {
    failCounts = {};
  }

  const total = rows.length;
  const strongFit = rows.filter(
    (r) => r.fitScore != null && r.fitScore >= 70,
  ).length;
  const pursuits =
    (counts.pursuit || 0) + (counts.submitted || 0) + (counts.go || 0);
  const submitted = counts.submitted || 0;
  const withValue = rows.filter(
    (r) => r.estimatedValue != null && Number.isFinite(r.estimatedValue),
  );
  const valueSum = withValue.reduce(
    (sum, r) => sum + (r.estimatedValue || 0),
    0,
  );

  return (
    <div className="space-y-3 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
            Procurement Pipeline
          </h1>
          <p className="mt-0.5 max-w-xl text-[13px] text-[var(--muted)]">
            Track and qualify opportunities for {session.orgName}
            {session.isDemo ? " · Demo data" : ""}.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {session.isDemo ? <Badge variant="warn">Demo data</Badge> : null}
          <Link href="/opportunities/discover">
            <Button size="sm" variant="outline" className="gap-1.5">
              <Compass size={14} />
              Discover
            </Button>
          </Link>
          <Link href="/opportunities/new">
            <Button size="sm" className="gap-1.5">
              <Plus size={14} />
              Manual
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Total Opportunities"
          value={String(total)}
          icon={Briefcase}
        />
        <KpiCard
          label="Strong fit"
          value={String(strongFit)}
          icon={Sparkles}
          hint="Stored Fit ≥ 70"
        />
        <KpiCard
          label="Est. value"
          value={
            withValue.length === 0
              ? "—"
              : valueSum >= 1_000_000
                ? `$${(valueSum / 1_000_000).toFixed(1)}M`
                : `$${Math.round(valueSum).toLocaleString()}`
          }
          icon={Target}
          hint={
            withValue.length === 0
              ? "No estimates on cards"
              : `${withValue.length} with value`
          }
        />
        <KpiCard label="Active pursuits" value={String(pursuits)} icon={Target} />
        <KpiCard
          label="Submitted"
          value={String(submitted)}
          icon={Trophy}
          hint={samGovConfigured() ? "SAM connected" : "SAM setup"}
        />
      </div>

      <PipelineToolbar view={view} q={q || ""} />

      {neonProbeDetail ? (
        <div
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-950"
          role="alert"
        >
          <strong>Neon database login failed.</strong> {neonProbeDetail}
          {" — "}
          In Vercel → Settings → Environment Variables, replace{" "}
          <code className="text-[12px]">DATABASE_URL</code> with a fresh{" "}
          <strong>pooled</strong> connection string from the Neon console, then
          Redeploy.{" "}
          <Link href="/settings/integrations" className="underline">
            Check Integrations
          </Link>
          .
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title={query ? "No matching opportunities" : "Pipeline is empty"}
          description={
            query
              ? "Try a broader search, or clear the query."
              : neonProbeDetail
                ? "Neon password/URL is wrong, so Saves cannot stick in Pipeline. Fix DATABASE_URL (pooled) in Vercel → Redeploy → Discover → Save."
                : neonOpportunitiesEnabled()
                  ? "No saved pursuits yet. Open Discover → click Save on a notice. If Save errors, Sync first then try again."
                  : neonConfigured()
                    ? "Neon URL is set but Pipeline has no saved rows. Open Discover → Save a notice."
                    : "Pipeline needs Neon. Set DATABASE_URL on Vercel, Sync on Discover, then Save."
          }
          action={
            <Link href="/opportunities/discover">
              <Button size="sm">Open Discover</Button>
            </Link>
          }
        />
      ) : view === "table" ? (
        <OpportunitiesTable
          mode="pipeline"
          data={rows.map((r) => ({
            id: r.id,
            title: r.title,
            agency: r.agency,
            location: r.location,
            stage: r.stage,
            dueAt: r.dueAt,
            fitScore: r.fitScore,
            sourceId: r.sourceId,
            isSynthetic: r.isSynthetic,
            noticeType: r.noticeType,
            externalId: r.externalId,
            summary: r.summary,
            eligibilityFailCount: failCounts[r.id] || 0,
          }))}
        />
      ) : (
        <PipelineKanban
          stages={activeStages}
          cards={rows.map((r) => ({
            id: r.id,
            title: r.title,
            agency: r.agency,
            location: r.location,
            stage: r.stage,
            dueAt: r.dueAt,
            ownerName: r.ownerMemberId
              ? memberName[r.ownerMemberId] || null
              : null,
            isSynthetic: Boolean(r.isSynthetic),
            fitScore: r.fitScore ?? null,
            estimatedValue: r.estimatedValue ?? null,
            sourceId: r.sourceId,
            noticeType: r.noticeType,
            externalId: r.externalId,
            summary: r.summary ?? null,
          }))}
        />
      )}
    </div>
  );
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const view = sp.view === "table" ? "table" : "kanban";
  return (
    <Suspense
      fallback={
        <div className="space-y-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <PipelineBody view={view} q={sp.q} />
    </Suspense>
  );
}
