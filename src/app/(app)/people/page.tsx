import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listEmployees } from "@/lib/queries/dashboard";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function PeopleBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const rows = listEmployees(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          People
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Employee profiles for SF 330 Section E / Part II.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No people yet"
          description="Add principals, technical leads, and proposal staff to reuse resumes across packages."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {rows.map((e) => {
            let disciplines: string[] = [];
            try {
              disciplines = e.disciplines ? JSON.parse(e.disciplines) : [];
            } catch {
              disciplines = [];
            }
            return (
              <Card key={e.id}>
                <CardHeader>
                  <CardTitle className="text-base">{e.fullName}</CardTitle>
                  <p className="text-xs text-[var(--charcoal)]/55">{e.title}</p>
                </CardHeader>
                <CardContent className="text-sm text-[var(--charcoal)]/70">
                  <p>
                    {e.yearsExperience ?? "—"} yrs experience ·{" "}
                    {e.yearsWithFirm ?? "—"} with firm
                  </p>
                  {disciplines.length > 0 ? (
                    <p className="mt-2 text-xs uppercase tracking-wide text-[var(--forest)]/70">
                      {disciplines.join(" · ")}
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PeoplePage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PeopleBody />
    </Suspense>
  );
}
