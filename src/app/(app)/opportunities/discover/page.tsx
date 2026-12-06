import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Briefcase, Compass, Sparkles, Target } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import {
  listDiscoverOpportunitiesPageDurable,
  listSearchProfiles,
  profileToFilters,
} from "@/lib/queries/opportunities";
import { eligibilityFailCountsByOpportunity } from "@/lib/queries/library";
import { OpportunitiesTable } from "@/components/opportunities/opportunities-table";
import { DiscoverPagination } from "@/components/opportunities/discover-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { aiConfigured } from "@/lib/auth/config";
import { SyncSamForm } from "@/components/opportunities/sync-sam-form";
import { LoadSampleNoticesForm } from "@/components/opportunities/load-sample-notices-form";
import { UsFlag } from "@/components/ui/us-flag";
import { DISCOVER_PAGE_SIZE } from "@/lib/db/neon-opportunities";

/** Sync action budget (Hobby-safe). Cron shares the same ceiling unless Pro. */
export const maxDuration = 60;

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
  const pageRaw = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;

  let profiles: ReturnType<typeof listSearchProfiles> = [];
  let rows: Awaited<
    ReturnType<typeof listDiscoverOpportunitiesPageDurable>
  >["rows"] = [];
  let total = 0;
  let pageSize = DISCOVER_PAGE_SIZE;
  let live = 0;
  let synthetic = 0;
  let failCounts: Record<string, number> = {};
  let loadError: string | null = null;

  try {
    profiles = listSearchProfiles(session.orgId);
    const activeProfile = profileId
      ? profiles.find((p) => p.id === profileId)
      : undefined;

    const filters = activeProfile
      ? profileToFilters(activeProfile)
      : {
          keywords: q,
          states: state ? [state.toUpperCase()] : [],
          naics: naics
            ? naics.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
        };

    const pageResult = await listDiscoverOpportunitiesPageDurable(
      session.orgId,
      filters,
      {
        page,
        pageSize: DISCOVER_PAGE_SIZE,
        source: source === "live" || source === "demo" ? source : undefined,
      },
    );
    rows = pageResult.rows;
    total = pageResult.total;
    pageSize = pageResult.pageSize;
    live = pageResult.live;
    synthetic = pageResult.synthetic;

    try {
      failCounts = eligibilityFailCountsByOpportunity(session.orgId);
    } catch (err) {
      console.error(
        "[bidora] eligibilityFailCountsByOpportunity",
        err instanceof Error ? err.message : err,
      );
    }
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Discover query failed";
    console.error("[bidora] DiscoverBody load", loadError);
  }

  const hasActiveFilters = Boolean(
    profileId ||
      (q && q.trim()) ||
      (state && state.trim()) ||
      (naics && naics.trim()),
  );

  // Fit uses stored library score — same definition as Overview / Pipeline.
  const strongFit = rows.filter(
    (r) => r.fitScore != null && r.fitScore >= 70,
  ).length;
  // Match uses profile/filter score — only meaningful with active filters.
  const strongMatch = hasActiveFilters
    ? rows.filter((r) => (r.matchScore ?? 0) >= 70).length
    : null;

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
            Sync uses the public SAM daily extract (nationwide A/E). Discover
            searches your Postgres store — not the SAM API per query.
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

      {loadError ? (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950"
          role="status"
        >
          Discover hit a temporary database glitch on this server instance.
          Use <strong>Sync SAM.gov</strong> below or open{" "}
          <Link href="/opportunities" className="underline">
            Pipeline
          </Link>
          .
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Opportunities"
          value={String(total)}
          icon={Briefcase}
          hint={`${live} live · ${synthetic} demo · ${pageSize}/page`}
        />
        <KpiCard
          label="Strong fit"
          value={String(strongFit)}
          icon={Sparkles}
          hint="On this page · Fit ≥ 70"
        />
        <KpiCard
          label={hasActiveFilters ? "Strong match" : "Live notices"}
          value={
            hasActiveFilters ? String(strongMatch ?? 0) : String(live)
          }
          icon={Target}
          hint={
            hasActiveFilters
              ? "Profile/filter Match ≥ 70 (this page)"
              : "Non-synthetic records (all pages)"
          }
        />
        <KpiCard
          label="SAM.gov"
          value="Bulk extract"
          icon={Compass}
          hint={
            aiConfigured()
              ? "Daily CSV sync · Bidora Intelligence analyze (budgeted)"
              : "Daily CSV sync · heuristic analyze"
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
        <div className="ml-auto">
          {total > 0 ? (
            <SyncSamForm compact />
          ) : (
            <Badge variant="outline">Sync below</Badge>
          )}
        </div>
      </div>

      {total === 0 ? (
        <EmptyState
          title={
            loadError
              ? "Discover temporarily unavailable"
              : "No opportunities in this workspace yet"
          }
          description="Sync pulls active nationwide A/E notices from the official SAM.gov daily CSV extract (no Opportunities API quota). Up to 3,000 genuine matches are saved to Postgres."
          action={
            <div className="flex w-full max-w-md flex-col items-center gap-3">
              <SyncSamForm />
              <LoadSampleNoticesForm />
              <Link href="/opportunities/new">
                <Button size="sm" variant="outline">
                  Create manual opportunity
                </Button>
              </Link>
              <Link
                href="/login"
                className="text-[12px] text-[var(--muted)] underline-offset-2 hover:underline"
              >
                Or open the seeded demo workspace from Sign in
              </Link>
            </div>
          }
        />
      ) : (
        <div className="space-y-2">
          <DiscoverPagination
            page={page}
            pageSize={pageSize}
            total={total}
            params={{
              profile: profileId,
              q,
              state,
              naics,
              source,
            }}
          />
          <Suspense fallback={<Skeleton className="h-48 w-full" />}>
            <OpportunitiesTable
              mode="discover"
              showMatch={hasActiveFilters}
              data={rows.map((r) => ({
                id: r.id,
                title: r.title,
                agency: r.agency,
                location: r.location,
                stage: r.stage || "new",
                dueAt: r.dueAt ?? null,
                fitScore: r.fitScore ?? null,
                matchScore: r.matchScore,
                sourceId: r.sourceId,
                isSynthetic: Boolean(r.isSynthetic),
                noticeType: r.noticeType,
                externalId: r.externalId ?? null,
                summary: r.summary,
                eligibilityFailCount: failCounts[r.id] || 0,
              }))}
            />
          </Suspense>
          <DiscoverPagination
            page={page}
            pageSize={pageSize}
            total={total}
            params={{
              profile: profileId,
              q,
              state,
              naics,
              source,
            }}
          />
        </div>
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
