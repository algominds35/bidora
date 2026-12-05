import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listOpportunities } from "@/lib/queries/dashboard";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { samGovConfigured } from "@/lib/auth/config";

async function OpportunitiesBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const rows = listOpportunities(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Opportunities
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Org-scoped pipeline rows from the database.
          </p>
        </div>
        {!samGovConfigured() ? (
          <Badge variant="warn">SAM.gov not connected</Badge>
        ) : (
          <Badge variant="mint">SAM.gov ready</Badge>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No opportunities yet"
          description={
            samGovConfigured()
              ? "Run an ingest or create a manual invited RFP to populate this inbox."
              : "SAM.gov credentials are missing, so live ingest is blocked. Seed the demo workspace or wait for Phase 2 manual create."
          }
        />
      ) : (
        <OpportunitiesTable
          data={rows.map((r) => ({
            id: r.id,
            title: r.title,
            agency: r.agency,
            location: r.location,
            stage: r.stage,
            dueAt: r.dueAt,
            fitScore: r.fitScore,
            sourceId: r.sourceId,
          }))}
        />
      )}
    </div>
  );
}

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <OpportunitiesBody />
    </Suspense>
  );
}
