import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listProjects } from "@/lib/queries/dashboard";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function ProjectsBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const rows = listProjects(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Projects
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Past-performance library (SF 330 Section F–oriented fields).
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No projects in library"
          description="Import or create past-performance projects to power matching and SF 330 drafts. Full CRUD lands in Phase 4."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <CardTitle className="text-base">{p.name}</CardTitle>
                <p className="text-xs text-[var(--charcoal)]/55">
                  {p.ownerClient}
                  {p.locationCity
                    ? ` · ${p.locationCity}, ${p.locationState}`
                    : ""}
                  {p.completionYear ? ` · ${p.completionYear}` : ""}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-[var(--charcoal)]/75 line-clamp-3">
                  {p.scopeSummary || "No scope summary yet."}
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <ProjectsBody />
    </Suspense>
  );
}
