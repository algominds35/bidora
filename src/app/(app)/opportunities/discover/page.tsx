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
import { eligibilityFailCountsByOpportunity } from "@/lib/queries/library";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { aiConfigured, samGovConfigured } from "@/lib/auth/config";
import { SyncSamForm } from "@/components/opportunities/sync-sam-form";
import { UsFlag } from "@/components/ui/us-flag";

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY","DC",
];

const NAICS_PRESETS = [
  { value: "541310", label: "541310 — Architectural Services" },
  { value: "541330", label: "541330 — Engineering Services" },
  { value: "541320", label: "541320 — Landscape Architectural" },
  { value: "236220", label: "236220 — Commercial Building Construction" },
];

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
  const source = typeof sp.source === "string" ? sp.source : undefined;

  const profiles = listSearchProfiles(session.orgId);
  const activeProfile = profileId
    ? profiles.find((p) => p.id === profileId)
    : undefined;

  const hasActiveFilters = Boolean(
    activeProfile ||
      (q && q.trim()) ||
      (state && state.trim()) ||
      (naics && naics.trim()),
  );

  const filters = activeProfile
    ? profileToFilters(activeProfile)
    : {
        keywords: q,
        states: state ? [state.toUpperCase()] : [],
        naics: naics
          ? naics.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
      };

  let rows = listDiscoverOpportunities(session.orgId, filters);
  if (source === "live") rows = rows.filter((r) => !r.isSynthetic);
  if (source === "demo") rows = rows.filter((r) => r.isSynthetic);

  let failCounts: Record<string, number> = {};
  try {
    failCounts = eligibilityFailCountsByOpportunity(session.orgId);
  } catch (err) {
    console.error(
      "[bidora] eligibilityFailCountsByOpportunity",
      err instanceof Error ? err.message : err,
    );
  }
  const samReady = samGovConfigured();
  // Fit uses stored library score — same definition as Overview / Pipeline.
  const strongFit = rows.filter(
    (r) => r.fitScore != null && r.fitScore >= 70,
  ).length;
  // Match uses profile/filter score — only meaningful with active filters.
  const strongMatch = hasActiveFilters
    ? rows.filter((r) => (r.matchScore ?? 0) >= 70).length
    : null;
  const synthetic = rows.filter((r) => r.isSynthetic).length;
  const live = rows.filter((r) => !r.isSynthetic).length;

  return (
    <div className="space-y-3 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
            Discover Opportunities
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Find and qualify notices for {session.orgName}.{" "}
            <span className="inline-flex items-center gap-1">
              <UsFlag /> SAM.gov
            </span>{" "}
            live ingest only with an API key — synthetic rows stay labeled.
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

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Opportunities"
          value={String(rows.length)}
          icon={Briefcase}
          hint={`${live} live · ${synthetic} demo`}
        />
        <KpiCard
          label="Strong fit"
          value={String(strongFit)}
          icon={Sparkles}
          hint="Stored Fit ≥ 70 (same as Pipeline)"
        />
        <KpiCard
          label={hasActiveFilters ? "Strong match" : "Live notices"}
          value={
            hasActiveFilters ? String(strongMatch ?? 0) : String(live)
          }
          icon={Target}
          hint={
            hasActiveFilters
              ? "Profile/filter Match ≥ 70"
              : "Non-synthetic records"
          }
        />
        <KpiCard
          label="SAM.gov"
          value={samReady ? "Connected" : "Setup"}
          icon={Compass}
          hint={
            aiConfigured() ? "AI key present" : "AI/semantic optional"
          }
        />
      </div>

      <p className="text-[11px] text-[var(--muted)]">
        Scoring: <strong className="text-[var(--charcoal)]">Fit</strong> is the
        stored library/project match on the opportunity record (Overview &amp;
        Pipeline).{" "}
        <strong className="text-[var(--charcoal)]">Match</strong> is the Discover
        profile/filter keyword score and appears only when filters or a saved
        search are active.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
        <form className="flex flex-1 flex-wrap items-center gap-2" method="get">
          {profileId ? (
            <input type="hidden" name="profile" value={profileId} />
          ) : null}
          <Input
            name="q"
            placeholder="Keywords"
            defaultValue={q || ""}
            className="h-8 max-w-[160px]"
          />
          <select
            name="state"
            defaultValue={state || ""}
            className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px] text-[var(--charcoal)]"
            aria-label="State filter"
          >
            <option value="">All states</option>
            {US_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            name="naics"
            defaultValue={naics || ""}
            className="h-8 max-w-[220px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px] text-[var(--charcoal)]"
            aria-label="NAICS filter"
          >
            <option value="">All NAICS</option>
            {NAICS_PRESETS.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </select>
          <select
            name="source"
            defaultValue={source || ""}
            className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px] text-[var(--charcoal)]"
            aria-label="Source filter"
          >
            <option value="">All sources</option>
            <option value="live">Live only</option>
            <option value="demo">Demo / synthetic</option>
          </select>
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
        <div className="ml-auto flex items-center gap-2">
          {samReady ? (
            <SyncSamForm />
          ) : (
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
        <Suspense fallback={<Skeleton className="h-48 w-full" />}>
          <OpportunitiesTable
            mode="discover"
            showMatch={hasActiveFilters}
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
              externalId: r.externalId,
              summary: r.summary,
              eligibilityFailCount: failCounts[r.id] || 0,
            }))}
          />
        </Suspense>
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
