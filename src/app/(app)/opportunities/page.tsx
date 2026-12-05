import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  Briefcase,
  CircleCheck,
  Compass,
  Plus,
  Target,
} from "lucide-react";
import { getSession } from "@/lib/auth/session";
import {
  listPipelineOpportunities,
  stageCounts,
} from "@/lib/queries/opportunities";
import { ensureDefaultPipelineStages } from "@/lib/collaboration/stages";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { PipelineKanban } from "@/components/opportunities/pipeline-kanban";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { samGovConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { orgMembers, users } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

async function PipelineBody({ view }: { view: string }) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const stages = ensureDefaultPipelineStages(session.orgId);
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

  const total = rows.length;
  const qualified = rows.filter(
    (r) => r.fitScore != null && r.fitScore >= 70,
  ).length;
  const pursuits =
    (counts.pursuit || 0) + (counts.submitted || 0) + (counts.go || 0);
  const withValue = rows.filter(
    (r) => r.estimatedValue != null && Number.isFinite(r.estimatedValue),
  );
  const valueSum = withValue.reduce(
    (sum, r) => sum + (r.estimatedValue || 0),
    0,
  );

  const stats = [
    {
      label: "In pipeline",
      value: String(total),
      hint: "Active opportunities",
      icon: Briefcase,
      tone: "bg-[var(--forest)]/8 text-[var(--forest)]",
    },
    {
      label: "Strong fit (≥70)",
      value: String(qualified),
      hint: "From scored notices only",
      icon: CircleCheck,
      tone: "bg-[var(--mint)]/35 text-[var(--forest)]",
    },
    {
      label: "Est. value",
      value:
        withValue.length === 0
          ? "—"
          : valueSum >= 1_000_000
            ? `$${(valueSum / 1_000_000).toFixed(1)}M`
            : `$${Math.round(valueSum).toLocaleString()}`,
      hint:
        withValue.length === 0
          ? "No values on open cards yet"
          : `${withValue.length} with known estimate`,
      icon: Target,
      tone: "bg-[var(--cloud)] text-[var(--forest)]",
    },
    {
      label: "Active pursuits",
      value: String(pursuits),
      hint: "Go + Pursuit + Submitted",
      icon: Compass,
      tone: "bg-[var(--forest)]/8 text-[var(--forest)]",
    },
  ];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--forest)]/45">
            Procurement
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl tracking-tight text-[var(--forest)] md:text-[2.15rem]">
            Pipeline
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--charcoal)]/65">
            Track and qualify opportunities for {session.orgName}. Move cards
            across stages, then open a notice for brief, matching, and package
            work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/opportunities/discover">
            <Button className="gap-2">
              <Compass size={16} />
              Discover opportunities
            </Button>
          </Link>
          <Link href="/opportunities/new">
            <Button variant="outline" className="gap-2">
              <Plus size={16} />
              Manual / invited
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--forest)]/8 pb-3">
        <div className="flex flex-wrap gap-1 rounded-xl bg-[var(--forest)]/[0.04] p-1">
          {(
            [
              { key: "kanban", label: "Pipeline", href: "/opportunities?view=kanban" },
              { key: "table", label: "Table", href: "/opportunities?view=table" },
            ] as const
          ).map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors",
                view === tab.key
                  ? "bg-white text-[var(--forest)] shadow-sm"
                  : "text-[var(--charcoal)]/55 hover:text-[var(--forest)]",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {samGovConfigured() ? (
            <Badge variant="mint">SAM.gov connected</Badge>
          ) : (
            <Badge variant="warn">SAM.gov setup needed</Badge>
          )}
          {session.isDemo ? <Badge variant="warn">Demo data</Badge> : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="flex items-start gap-3 rounded-2xl border border-[var(--forest)]/8 bg-white/75 px-4 py-3.5 backdrop-blur-sm"
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  stat.tone,
                )}
              >
                <Icon size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--charcoal)]/45">
                  {stat.label}
                </p>
                <p className="mt-0.5 font-[family-name:var(--font-display)] text-2xl tracking-tight text-[var(--forest)]">
                  {stat.value}
                </p>
                <p className="text-[11px] text-[var(--charcoal)]/50">{stat.hint}</p>
              </div>
            </div>
          );
        })}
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
        <div className="overflow-hidden rounded-2xl border border-[var(--forest)]/8 bg-white/80">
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
        </div>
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
