import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  listPipelineOpportunities,
  stageCounts,
} from "@/lib/queries/opportunities";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { samGovConfigured } from "@/lib/auth/config";

async function PipelineBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const rows = listPipelineOpportunities(session.orgId);
  const counts = stageCounts(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Pipeline
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Shared acquisition pipeline for {session.orgName}. Dismissed notices
            are hidden.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/opportunities/discover">
            <Button variant="outline">Discover</Button>
          </Link>
          <Link href="/opportunities/profiles">
            <Button variant="outline">Search profiles</Button>
          </Link>
          <Link href="/opportunities/new">
            <Button>Manual / invited</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {Object.entries(counts).map(([stage, count]) => (
          <Badge key={stage} variant="muted">
            {STAGE_LABELS[stage as OpportunityStage] || stage}: {count}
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
      ) : (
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
            isSynthetic: Boolean(r.isSynthetic),
            noticeType: r.noticeType,
          }))}
        />
      )}
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PipelineBody />
    </Suspense>
  );
}
