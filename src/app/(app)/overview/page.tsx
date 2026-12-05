import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getDashboardStats } from "@/lib/queries/dashboard";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { samGovConfigured, stripeConfigured } from "@/lib/auth/config";

async function DashboardBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stats = getDashboardStats(session.orgId);
  const isEmpty =
    stats.opportunityCount === 0 &&
    stats.projectCount === 0 &&
    stats.employeeCount === 0;

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--forest)]/60">
            Overview
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            {session.orgName}
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Pipeline health for your active workspace
            {session.isDemo ? " (isolated demo data)" : ""}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/opportunities">
            <Button variant="outline">View opportunities</Button>
          </Link>
          <Link href="/settings/core-eight">
            <Button variant="outline">Core Eight</Button>
          </Link>
          <Link href="/settings">
            <Button>Firm settings</Button>
          </Link>
        </div>
      </div>

      {session.isDemo ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          You are in the <strong>Northridge Collaborative</strong> demo
          workspace. Synthetic opportunities, projects, and people are isolated
          from real firm data.
        </div>
      ) : null}

      {isEmpty ? (
        <EmptyState
          title="Your workspace is ready"
          description="No opportunities or library records yet. Complete firm profile, invite teammates, or open the demo workspace to explore Bidora with synthetic A/E data."
          action={
            <div className="flex flex-wrap gap-2">
              <Link href="/onboarding">
                <Button>Continue onboarding</Button>
              </Link>
              <Link href="/settings/integrations">
                <Button variant="outline">Check integrations</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Opportunities", value: stats.opportunityCount },
              { label: "Projects", value: stats.projectCount },
              { label: "People", value: stats.employeeCount },
              { label: "Packages", value: stats.packageCount },
            ].map((item) => (
              <Card key={item.label}>
                <CardHeader className="pb-0">
                  <CardDescription>{item.label}</CardDescription>
                  <CardTitle className="text-3xl tabular-nums">{item.value}</CardTitle>
                </CardHeader>
                <CardContent />
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <Card>
              <CardHeader>
                <CardTitle>Upcoming deadlines</CardTitle>
                <CardDescription>
                  DB-backed opportunities for this org only
                </CardDescription>
              </CardHeader>
              <CardContent>
                {stats.upcoming.length === 0 ? (
                  <EmptyState
                    title="No upcoming deadlines"
                    description={
                      samGovConfigured()
                        ? "Watch SAM.gov notices or add a manual opportunity."
                        : "SAM.gov API key is not configured — ingest is blocked. Add a manual opportunity or set SAM_GOV_API_KEY."
                    }
                    className="py-6"
                  />
                ) : (
                  <ul className="divide-y divide-[var(--forest)]/8">
                    {stats.upcoming.map((o) => (
                      <li
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{o.title}</p>
                          <p className="text-xs text-[var(--charcoal)]/55">
                            {o.agency || "Agency TBD"}
                            {o.dueAt
                              ? ` · due ${new Date(o.dueAt).toLocaleDateString("en-US", { timeZone: "Europe/Paris" })}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {o.fitScore != null ? (
                            <span className="text-xs tabular-nums text-[var(--forest)]">
                              Fit {o.fitScore}
                            </span>
                          ) : null}
                          <Badge variant="muted">
                            {STAGE_LABELS[o.stage as OpportunityStage] || o.stage}
                          </Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Library health</CardTitle>
                <CardDescription>Past-performance completeness</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>Avg. completeness</span>
                    <span className="tabular-nums font-medium">
                      {stats.avgCompleteness}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--forest)]/10">
                    <div
                      className="h-full rounded-full bg-[var(--mint)] transition-all duration-700"
                      style={{ width: `${stats.avgCompleteness}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <p className="text-[var(--charcoal)]/65">Pipeline by stage</p>
                  {Object.keys(stats.byStage).length === 0 ? (
                    <p className="text-xs text-[var(--charcoal)]/50">No stages yet</p>
                  ) : (
                    Object.entries(stats.byStage).map(([stage, count]) => (
                      <div key={stage} className="flex justify-between">
                        <span>
                          {STAGE_LABELS[stage as OpportunityStage] || stage}
                        </span>
                        <span className="tabular-nums">{count}</span>
                      </div>
                    ))
                  )}
                </div>
                {!stripeConfigured() ? (
                  <p className="rounded-md bg-[var(--forest)]/5 px-3 py-2 text-xs text-[var(--charcoal)]/70">
                    Billing: Stripe not connected. Trial state is local-only until
                    Stripe keys are added.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function DashboardFallback() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 sm:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardBody />
    </Suspense>
  );
}
