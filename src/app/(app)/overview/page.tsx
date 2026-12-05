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

function formatValue(sum: number, count: number) {
  if (count === 0) return "—";
  if (sum >= 1_000_000) return `$${(sum / 1_000_000).toFixed(1)}M`;
  return `$${Math.round(sum).toLocaleString()}`;
}

async function DashboardBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stats = getDashboardStats(session.orgId);
  const firstName = session.fullName.split(/\s+/)[0] || session.fullName;
  const pursuits =
    (stats.byStage.go || 0) +
    (stats.byStage.pursuit || 0) +
    (stats.byStage.submitted || 0);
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
        <div className="flex gap-1.5">
          <Link href="/opportunities">
            <Button variant="outline" size="sm">
              Open pipeline
            </Button>
          </Link>
          <Link href="/opportunities/discover">
            <Button size="sm" className="gap-1.5">
              <Compass size={14} />
              Discover
            </Button>
          </Link>
        </div>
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
              hint="From stored records"
            />
            <KpiCard
              label="Strong fit"
              value={String(stats.strongFitCount)}
              icon={Sparkles}
              hint={
                stats.avgFitScore != null
                  ? `Avg fit ${stats.avgFitScore}% · ≥ 70`
                  : "Fit score ≥ 70 (stored)"
              }
            />
            <KpiCard
              label="Due in 14 days"
              value={String(stats.dueSoonCount)}
              icon={CalendarClock}
              hint="Open pursuits only"
            />
            <KpiCard
              label="Est. pipeline value"
              value={formatValue(
                stats.estimatedValueSum,
                stats.estimatedValueCount,
              )}
              icon={Target}
              hint={
                stats.estimatedValueCount === 0
                  ? "No estimates on records"
                  : `${stats.estimatedValueCount} with value · ${pursuits} active`
              }
            />
          </div>

          {stats.actions.length > 0 ? (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[var(--border)] py-3">
                <CardTitle>Actionable intelligence</CardTitle>
                <span className="text-[11px] text-[var(--muted)]">
                  Derived from workspace records
                </span>
              </CardHeader>
              <CardContent className="grid gap-2 py-3 sm:grid-cols-2 xl:grid-cols-3">
                {stats.actions.map((a) => (
                  <Link
                    key={a.id}
                    href={a.href}
                    className="rounded-md border border-[var(--border)] bg-[var(--cloud)]/60 px-3 py-2.5 transition-colors hover:border-[var(--forest)]/25"
                  >
                    <p className="text-[13px] font-semibold text-[var(--charcoal)]">
                      {a.title}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                      {a.detail}
                    </p>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            <InsightCard
              title="Needs triage"
              count={stats.needsTriageCount}
              description="New + Triage stages"
              href="/opportunities"
              icon={Briefcase}
              tone="amber"
              demo={session.isDemo}
            />
            <InsightCard
              title="Active pursuits"
              count={pursuits}
              description="Go + Pursuit + Submitted"
              href="/opportunities"
              icon={Target}
              tone="green"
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
                  <CardTitle>Upcoming deadlines</CardTitle>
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
                              {o.isSynthetic ? (
                                <span className="ml-1.5 text-[10px] text-amber-700">
                                  Demo
                                </span>
                              ) : null}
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
                  Object.entries(stats.byStage).map(([stage, count]) => {
                    const max = Math.max(
                      ...Object.values(stats.byStage),
                      1,
                    );
                    return (
                      <div key={stage} className="space-y-1">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="text-[var(--charcoal)]">
                            {STAGE_LABELS[stage as OpportunityStage] || stage}
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--forest)]">
                            {count}
                          </span>
                        </div>
                        <div className="h-1 overflow-hidden rounded-full bg-[var(--cloud)]">
                          <div
                            className="h-full rounded-full bg-[var(--forest)]/70"
                            style={{ width: `${(count / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
                <div className="rounded-md bg-[var(--cloud)] px-2.5 py-2 text-[12px] text-[var(--muted)]">
                  Library completeness{" "}
                  <strong className="text-[var(--charcoal)]">
                    {stats.avgCompleteness}%
                  </strong>
                  {" · "}
                  {stats.projectCount} projects / {stats.employeeCount} people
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
