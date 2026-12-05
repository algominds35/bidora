import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import {
  listPipelineOpportunities,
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
import { samGovConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { orgMembers, users } from "@/lib/db/schema";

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

  let rows = listPipelineOpportunities(session.orgId);
  const counts = stageCounts(session.orgId);
  const query = (q || "").trim().toLowerCase();
  if (query) {
    rows = rows.filter((r) => {
      const hay = `${r.title} ${r.agency || ""} ${r.location || ""}`.toLowerCase();
      return hay.includes(query);
    });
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

  const total = rows.length;
  const strongFit = rows.filter(
    (r) => r.fitScore != null && r.fitScore >= 70,
  ).length;
  const pursuits =
    (counts.pursuit || 0) + (counts.submitted || 0) + (counts.go || 0);

  const kpis = [
    { label: "Open", value: String(total) },
    { label: "Strong fit", value: String(strongFit) },
    { label: "Pursuits", value: String(pursuits) },
    {
      label: "SAM",
      value: samGovConfigured() ? "Connected" : "Setup",
    },
  ];

  return (
    <div className="space-y-3 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="page-title">Pipeline</h1>
          <p className="text-[13px] text-[var(--muted)]">
            {session.orgName}
            {session.isDemo ? " · Demo data" : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {session.isDemo ? <Badge variant="warn">Demo data</Badge> : null}
          <Link href="/opportunities/discover">
            <Button size="sm" variant="outline">
              <Search size={14} />
              Discover
            </Button>
          </Link>
          <Link href="/opportunities/new">
            <Button size="sm">
              <Plus size={14} />
              Manual
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="flex h-14 items-center justify-between overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] px-3"
          >
            <span className="relative pl-2 text-[12px] text-[var(--muted)] before:absolute before:left-0 before:top-1/2 before:h-3 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-[var(--forest)] before:content-['']">
              {k.label}
            </span>
            <span className="text-sm font-semibold tabular-nums text-[var(--forest)]">
              {k.value}
            </span>
          </div>
        ))}
      </div>

      <PipelineToolbar view={view} q={q || ""} />

      {rows.length === 0 ? (
        <EmptyState
          title={query ? "No matching opportunities" : "Pipeline is empty"}
          description={
            query
              ? "Try a broader search, or clear the query."
              : "Save notices from Discover, sync SAM.gov when a key is present, or create a manual invited RFP."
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
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <PipelineBody view={view} q={sp.q} />
    </Suspense>
  );
}
