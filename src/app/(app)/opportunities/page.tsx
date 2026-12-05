import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import {
  listPipelineOpportunities,
  stageCounts,
} from "@/lib/queries/opportunities";
import { ensureDefaultPipelineStages } from "@/lib/collaboration/actions";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { PipelineKanban } from "@/components/opportunities/pipeline-kanban";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { samGovConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { orgMembers, users } from "@/lib/db/schema";

async function PipelineBody({ view }: { view: string }) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stages = await ensureDefaultPipelineStages(session.orgId);
  const activeStages = stages
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => ({ key: s.stageKey, label: s.label }));

  const rows = listPipelineOpportunities(session.orgId);
  const counts = stageCounts(session.orgId);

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

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Pipeline
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Kanban + table collaboration for {session.orgName}. Stages are
            customizable in Settings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/opportunities?view=kanban">
            <Button variant={view === "table" ? "outline" : "secondary"} size="sm">
              Kanban
            </Button>
          </Link>
          <Link href="/opportunities?view=table">
            <Button variant={view === "kanban" ? "outline" : "secondary"} size="sm">
              Table
            </Button>
          </Link>
          <Link href="/opportunities/discover">
            <Button variant="outline">Discover</Button>
          </Link>
          <Link href="/opportunities/new">
            <Button>Manual / invited</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {activeStages.map((s) => (
          <Badge key={s.key} variant="muted">
            {s.label}: {counts[s.key] || 0}
          </Badge>
        ))}
        {!samGovConfigured() ? (
          <Badge variant="warn">SAM.gov not connected</Badge>
        ) : (
          <Badge variant="mint">SAM.gov ready</Badge>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Pipeline is empty"
          description="Save notices from Discover, sync SAM.gov when a key is present, or create a manual invited RFP."
          action={
            <Link href="/opportunities/discover">
              <Button>Open Discover</Button>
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
            stage: r.stage,
            dueAt: r.dueAt,
            ownerName: r.ownerMemberId
              ? memberName[r.ownerMemberId] || null
              : null,
            isSynthetic: Boolean(r.isSynthetic),
          }))}
        />
      )}
    </div>
  );
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const sp = await searchParams;
  const view = sp.view === "table" ? "table" : "kanban";
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PipelineBody view={view} />
    </Suspense>
  );
}
