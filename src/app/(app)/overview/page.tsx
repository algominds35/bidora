import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  Compass,
  FileStack,
  FolderKanban,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { getDashboardStats } from "@/lib/queries/dashboard";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard, InsightCard } from "@/components/ui/kpi-card";
import { samGovConfigured } from "@/lib/auth/config";

function greeting() {
  // Display in user's Europe/Paris zone
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Europe/Paris",
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

async function DashboardBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stats = getDashboardStats(session.orgId);
  const firstName = session.fullName.split(/\s+/)[0] || session.fullName;
  const strongFit = stats.upcoming.filter(
    (o) => o.fitScore != null && o.fitScore >= 70,
  ).length;
  const pursuits =
    (stats.byStage.go || 0) +
    (stats.byStage.pursuit || 0) +
    (stats.byStage.submitted || 0);
  const deadlines = stats.upcoming.length;
  const isEmpty =
    stats.opportunityCount === 0 &&
    stats.projectCount === 0 &&
    stats.employeeCount === 0;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.35rem] font-semibold tracking-tight text-[var(--charcoal)]">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Procurement intelligence for {session.orgName}
            {session.isDemo ? " · Demo data" : ""}.
          </p>
        </div>
        <Link href="/opportunities/discover">
          <Button className="gap-1.5">
            <Compass size={14} />
            Discover Opportunities
          </Button>
        </Link>
      </div>

      {isEmpty ? (
        <EmptyState
          title="Your workspace is ready"
          description="No opportunities or library records yet. Complete firm profile or open Discover."
          action={
            <Link href="/opportunities/discover">
              <Button>Open Discover</Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Opportunities"
              value={String(stats.opportunityCount)}
              icon={Briefcase}
              hint="In this workspace"
            />
            <KpiCard
              label="Strong fit"
              value={String(strongFit)}
              icon={Sparkles}
              hint="Fit score ≥ 70 (stored)"
            />
            <KpiCard
              label="Active pursuits"
              value={String(pursuits)}
              icon={Target}
              hint="Go + Pursuit + Submitted"
            />
            <KpiCard
              label="Library"
              value={`${stats.projectCount} / ${stats.employeeCount}`}
              icon={FolderKanban}
              hint={`Projects / people · ${stats.avgCompleteness}% avg`}
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            <InsightCard
              title="Open opportunities"
              count={stats.opportunityCount}
              description="In pipeline for this org"
              href="/opportunities"
              icon={Briefcase}
              tone="green"
              demo={session.isDemo}
            />
            <InsightCard
              title="Upcoming deadlines"
              count={deadlines}
              description="Due dates on open pursuits"
              href="/opportunities"
              icon={CalendarClock}
              tone="amber"
              demo={session.isDemo}
            />
            <InsightCard
              title="Packages"
              count={stats.packageCount}
              description="SF 330 / application workspaces"
              href="/packages"
              icon={FileStack}
              tone="violet"
              demo={session.isDemo}
            />
            <InsightCard
              title="People library"
              count={stats.employeeCount}
              description="Active employee profiles"
              href="/people"
              icon={Users}
              tone="blue"
              demo={session.isDemo}
            />
            <InsightCard
              title="Project library"
              count={stats.projectCount}
              description={`Avg completeness ${stats.avgCompleteness}%`}
              href="/projects"
              icon={FolderKanban}
              tone="green"
              demo={session.isDemo}
            />
            <InsightCard
              title={samGovConfigured() ? "SAM.gov ready" : "SAM setup needed"}
              count={samGovConfigured() ? "OK" : "!"}
              description={
                samGovConfigured()
                  ? "Live sync available in Discover"
                  : "Add SAM_GOV_API_KEY for live notices"
              }
              href="/settings/integrations"
              icon={AlertTriangle}
              tone={samGovConfigured() ? "green" : "rose"}
              demo={session.isDemo}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-[1.4fr_0.8fr]">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[var(--border)] py-3">
                <div className="flex items-center gap-2">
                  <CardTitle>Recent opportunities</CardTitle>
                  {session.isDemo ? (
                    <Badge variant="warn">Synthetic Demo</Badge>
                  ) : null}
                </div>
                <Link
                  href="/opportunities"
                  className="text-[12px] font-medium text-[var(--forest)] hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent className="p-0">
                {stats.upcoming.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[13px] text-[var(--muted)]">
                    No upcoming deadlines yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--cloud)] text-[11px] uppercase tracking-[0.04em] text-[var(--muted)]">
                          <th className="px-3 py-2 font-medium">Opportunity</th>
                          <th className="px-3 py-2 font-medium">Agency</th>
                          <th className="px-3 py-2 font-medium">Due</th>
                          <th className="px-3 py-2 font-medium">Fit</th>
                          <th className="px-3 py-2 font-medium">Stage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.upcoming.map((o) => (
                          <tr
                            key={o.id}
                            className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--cloud)]"
                          >
                            <td className="px-3 py-2.5">
                              <Link
                                href={`/opportunities/${o.id}`}
                                className="font-medium text-[var(--charcoal)] hover:text-[var(--forest)]"
                              >
                                {o.title}
                              </Link>
                            </td>
                            <td className="px-3 py-2.5 text-[var(--muted)]">
                              {o.agency || "—"}
                            </td>
                            <td className="px-3 py-2.5 text-[var(--muted)]">
                              {o.dueAt
                                ? new Date(o.dueAt).toLocaleDateString("en-US", {
                                    timeZone: "Europe/Paris",
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "—"}
                            </td>
                            <td className="px-3 py-2.5">
                              {o.fitScore != null ? (
                                <Badge
                                  variant={
                                    o.fitScore >= 70
                                      ? "mint"
                                      : o.fitScore >= 50
                                        ? "warn"
                                        : "muted"
                                  }
                                >
                                  Fit {Math.round(o.fitScore)}%
                                </Badge>
                              ) : (
                                <span className="text-[var(--muted)]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge variant="muted">
                                {STAGE_LABELS[o.stage as OpportunityStage] ||
                                  o.stage}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[var(--border)] py-3">
                <CardTitle>Pipeline by stage</CardTitle>
                <Link
                  href="/opportunities"
                  className="text-[12px] font-medium text-[var(--forest)] hover:underline"
                >
                  Open board
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5 py-3">
                {Object.keys(stats.byStage).length === 0 ? (
                  <p className="text-[13px] text-[var(--muted)]">No stages yet</p>
                ) : (
                  Object.entries(stats.byStage).map(([stage, count]) => (
                    <div
                      key={stage}
                      className="flex items-center justify-between rounded-md border border-[var(--border)] px-2.5 py-2 text-[13px]"
                    >
                      <span className="text-[var(--charcoal)]">
                        {STAGE_LABELS[stage as OpportunityStage] || stage}
                      </span>
                      <span className="font-semibold tabular-nums text-[var(--forest)]">
                        {count}
                      </span>
                    </div>
                  ))
                )}
                <div className="rounded-md bg-[var(--cloud)] px-2.5 py-2 text-[12px] text-[var(--muted)]">
                  Avg project completeness{" "}
                  <strong className="text-[var(--charcoal)]">
                    {stats.avgCompleteness}%
                  </strong>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-2 sm:grid-cols-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        </div>
      }
    >
      <DashboardBody />
    </Suspense>
  );
}
