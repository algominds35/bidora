import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listEmployees, libraryGapSummary } from "@/lib/queries/library";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

async function PeopleBody({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const rows = listEmployees(session.orgId, { q });
  const gaps = libraryGapSummary(session.orgId);

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.25rem] font-semibold tracking-tight text-[var(--charcoal)]">
            People
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Qualifications & resumes for SF 330 Section E / Part II. Avg profile
            completeness {gaps.avgPeopleCompleteness}%
            {session.isDemo ? " · Demo data" : ""}.
          </p>
        </div>
        <Link href="/people/new">
          <Button size="sm">Add person</Button>
        </Link>
      </div>

      <form method="get" className="flex gap-2">
        <Input name="q" placeholder="Search name or title" defaultValue={q || ""} className="max-w-sm" />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title="No people yet"
          description="Add principals and technical staff with licenses and expiration dates."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {rows.map((e) => (
            <Card key={e.id}>
              <CardHeader>
                <div className="flex flex-wrap gap-1">
                  {e.isSynthetic ? <Badge variant="warn">Synthetic</Badge> : null}
                  {e.reviewStatus === "needs_review" ? (
                    <Badge variant="warn">Needs review</Badge>
                  ) : null}
                </div>
                <Link href={`/people/${e.id}`} className="hover:underline">
                  <CardTitle className="text-base">{e.fullName}</CardTitle>
                </Link>
                <p className="text-xs text-[var(--charcoal)]/55">{e.title}</p>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-[var(--charcoal)]/70">
                <p>
                  {e.yearsExperience ?? "—"} yrs ·{" "}
                  {e.availability || "availability n/a"}
                </p>
                <div className="text-xs">
                  Completeness{" "}
                  <span className="tabular-nums font-medium">
                    {e.completenessScore}%
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PeopleBody searchParams={searchParams} />
    </Suspense>
  );
}
