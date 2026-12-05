import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listProjects, libraryGapSummary } from "@/lib/queries/library";
import { archiveProject, duplicateProject, importProjectsCsv } from "@/lib/library/actions";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CsvImportForm } from "@/components/library/csv-import-form";

async function ProjectsBody({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const typology = typeof sp.typology === "string" ? sp.typology : undefined;
  const rows = listProjects(session.orgId, { q, typology });
  const gaps = libraryGapSummary(session.orgId);

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
            Projects
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Past-performance library with deterministic completeness scoring.
            Avg completeness {gaps.avgProjectCompleteness}%
            {session.isDemo ? " · Demo data" : ""}.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/projects/new">
            <Button size="sm">Add project</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <form className="flex flex-wrap gap-2" method="get">
          <Input name="q" placeholder="Search name, client, scope" defaultValue={q || ""} className="max-w-xs" />
          <Input name="typology" placeholder="Typology filter" defaultValue={typology || ""} className="max-w-[160px]" />
          <Button type="submit" variant="outline">
            Filter
          </Button>
        </form>
        <CsvImportForm action={importProjectsCsv} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No projects in library"
          description="Add SF 330 Section F references manually or import a CSV (queued for review)."
          action={
            <Link href="/projects/new">
              <Button>Create project</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((p) => (
            <Card key={p.id}>
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link href={`/projects/${p.id}`} className="hover:underline">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                  </Link>
                  <div className="flex flex-wrap gap-1">
                    {p.isSynthetic ? <Badge variant="warn">Synthetic</Badge> : null}
                    {p.reviewStatus === "needs_review" ? (
                      <Badge variant="warn">Needs review</Badge>
                    ) : (
                      <Badge variant="muted">{p.reviewStatus}</Badge>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[var(--charcoal)]/55">
                  {p.ownerClient || "Client TBD"}
                  {p.locationCity ? ` · ${p.locationCity}, ${p.locationState}` : ""}
                  {p.completionYear ? ` · ${p.completionYear}` : ""}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="line-clamp-2 text-sm text-[var(--charcoal)]/75">
                  {p.scopeSummary || "No scope summary."}
                </p>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>Completeness</span>
                    <span className="tabular-nums">{p.completenessScore}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--forest)]/10">
                    <div
                      className="h-full bg-[var(--mint)]"
                      style={{ width: `${p.completenessScore}%` }}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <form action={duplicateProject}>
                    <input type="hidden" name="id" value={p.id} />
                    <Button size="sm" variant="outline" type="submit">
                      Duplicate
                    </Button>
                  </form>
                  <form action={archiveProject}>
                    <input type="hidden" name="id" value={p.id} />
                    <Button size="sm" variant="ghost" type="submit">
                      Archive
                    </Button>
                  </form>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <ProjectsBody searchParams={searchParams} />
    </Suspense>
  );
}
