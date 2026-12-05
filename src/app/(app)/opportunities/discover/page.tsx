import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { aiConfigured, samGovConfigured } from "@/lib/auth/config";
import { listAdapters } from "@/lib/integrations/procurement/registry";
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
  const adapters = listAdapters();
  const samReady = samGovConfigured();

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Discover opportunities
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Filter org-scoped notices. Live SAM.gov ingest only runs with an API
            key — synthetic demo rows stay labeled.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/opportunities/profiles">
            <Button variant="outline">Manage profiles</Button>
          </Link>
          <Link href="/opportunities">
            <Button variant="ghost">Back to pipeline</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Filters</CardTitle>
            <CardDescription>
              Keyword + structured match
              {aiConfigured()
                ? " · semantic hook pending embeddings (Phase 3)"
                : " · AI/semantic unavailable without AI key"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-3 sm:grid-cols-4" method="get">
              <Input name="q" placeholder="Keywords" defaultValue={q || ""} />
              <Input name="state" placeholder="State (CO)" defaultValue={state || ""} />
              <Input name="naics" placeholder="NAICS (541310)" defaultValue={naics || ""} />
              <Button type="submit">Apply</Button>
            </form>
            {profiles.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {profiles.map((p) => (
                  <Link key={p.id} href={`/opportunities/discover?profile=${p.id}`}>
                    <Badge variant={profileId === p.id ? "mint" : "outline"}>
                      {p.name}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sources</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {adapters.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2">
                <span>{a.name}</span>
                <Badge variant={a.configured ? "mint" : "warn"}>
                  {a.configured ? "Connected" : "Setup needed"}
                </Badge>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <span>Manual / invited</span>
              <Badge variant="mint">Available</Badge>
            </div>
            {!samReady ? (
              <p className="text-xs text-[var(--charcoal)]/60">
                Add <code>SAM_GOV_API_KEY</code> to fetch live notices. Until then,
                Discover shows labeled synthetic + manual rows only.
              </p>
            ) : (
              <SyncSamForm />
            )}
          </CardContent>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No matching opportunities"
          description={
            samReady
              ? "Try broader filters or run a SAM.gov sync."
              : "No live SAM data without an API key. Open the demo workspace or create a manual opportunity."
          }
          action={
            <Link href="/opportunities/new">
              <Button>Create manual opportunity</Button>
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
