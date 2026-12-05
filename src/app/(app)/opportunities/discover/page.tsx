import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Briefcase, Compass, Sparkles, Target } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import {
  listDiscoverOpportunities,
  listSearchProfiles,
  profileToFilters,
} from "@/lib/queries/opportunities";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { aiConfigured, samGovConfigured } from "@/lib/auth/config";
import { SyncSamForm } from "@/components/opportunities/sync-sam-form";

async function DiscoverBody({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const sp = await searchParams;
  const profileId = typeof sp.profile === "string" ? sp.profile : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const state = typeof sp.state === "string" ? sp.state : undefined;
  const naics = typeof sp.naics === "string" ? sp.naics : undefined;

  const profiles = listSearchProfiles(session.orgId);
  const activeProfile = profileId
    ? profiles.find((p) => p.id === profileId)
    : undefined;

  const filters = activeProfile
    ? profileToFilters(activeProfile)
    : {
        keywords: q,
        states: state ? [state.toUpperCase()] : [],
        naics: naics ? naics.split(",").map((s) => s.trim()).filter(Boolean) : [],
      };

  const rows = listDiscoverOpportunities(session.orgId, filters);
  const samReady = samGovConfigured();
  const strong = rows.filter(
    (r) => (r.matchScore ?? r.fitScore ?? 0) >= 70,
  ).length;
  const synthetic = rows.filter((r) => r.isSynthetic).length;

  return (
    <div className="space-y-3 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
            Discover Opportunities
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Find and qualify notices for {session.orgName}. Live SAM.gov ingest
            only with an API key — synthetic rows stay labeled.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Link href="/opportunities/profiles">
            <Button size="sm" variant="outline">
              Saved searches
            </Button>
          </Link>
          <Link href="/opportunities">
            <Button size="sm" variant="outline">
              Pipeline
            </Button>
          </Link>
          <Link href="/opportunities/new">
            <Button size="sm" className="gap-1.5">
              <Compass size={14} />
              Manual opportunity
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-[var(--border)] pb-0">
        <span className="border-b-2 border-[var(--forest)] px-3 py-2 text-[13px] font-medium text-[var(--forest)]">
          Opportunities
        </span>
        <Link
          href="/opportunities/profiles"
          className="px-3 py-2 text-[13px] text-[var(--muted)] hover:text-[var(--charcoal)]"
        >
          Saved Searches
        </Link>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Opportunities"
          value={String(rows.length)}
          icon={Briefcase}
        />
        <KpiCard
          label="Strong match"
          value={String(strong)}
          icon={Sparkles}
          hint="Score ≥ 70"
        />
        <KpiCard
          label="Synthetic / demo"
          value={String(synthetic)}
          icon={Target}
        />
        <KpiCard
          label="SAM.gov"
          value={samReady ? "Connected" : "Setup"}
          icon={Compass}
          hint={
            aiConfigured()
              ? "AI key present"
              : "AI/semantic optional"
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
        <form className="flex flex-1 flex-wrap items-center gap-2" method="get">
          <Input
            name="q"
            placeholder="Keywords"
            defaultValue={q || ""}
            className="h-7 max-w-[180px]"
          />
          <Input
            name="state"
            placeholder="State"
            defaultValue={state || ""}
            className="h-7 max-w-[100px]"
          />
          <Input
            name="naics"
            placeholder="NAICS"
            defaultValue={naics || ""}
            className="h-7 max-w-[120px]"
          />
          <Button type="submit" size="sm">
            Apply
          </Button>
        </form>
        {profiles.map((p) => (
          <Link key={p.id} href={`/opportunities/discover?profile=${p.id}`}>
            <Badge variant={profileId === p.id ? "mint" : "outline"}>
              {p.name}
            </Badge>
          </Link>
        ))}
        <div className="ml-auto">
          {samReady ? <SyncSamForm /> : (
            <Badge variant="warn">SAM key needed for live sync</Badge>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No matching opportunities"
          description={
            samReady
              ? "Try broader filters or run a SAM.gov sync."
              : "No live SAM data without an API key. Create a manual opportunity or use demo rows."
          }
          action={
            <Link href="/opportunities/new">
              <Button size="sm">Create manual opportunity</Button>
            </Link>
          }
        />
      ) : (
        <OpportunitiesTable
          mode="discover"
          data={rows.map((r) => ({
            id: r.id,
            title: r.title,
            agency: r.agency,
            location: r.location,
            stage: r.stage,
            dueAt: r.dueAt,
            fitScore: r.fitScore,
            matchScore: r.matchScore,
            sourceId: r.sourceId,
            isSynthetic: Boolean(r.isSynthetic),
            noticeType: r.noticeType,
          }))}
        />
      )}
    </div>
  );
}

export default function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <DiscoverBody searchParams={searchParams} />
    </Suspense>
  );
}
