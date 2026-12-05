import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listPackages } from "@/lib/queries/dashboard";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function PackagesBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const rows = listPackages(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Packages
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Pursuit application drafts (SF 330 and related forms).
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No packages yet"
          description="When you mark an opportunity Go, Bidora will host SF 330 drafts here. Draft generation is Phase 5."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <Card key={a.id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">{a.title}</CardTitle>
                  <p className="text-xs text-[var(--charcoal)]/55">
                    {a.formType.toUpperCase()}
                    {a.dueAt
                      ? ` · due ${new Date(a.dueAt).toLocaleDateString("en-US", { timeZone: "Europe/Paris" })}`
                      : ""}
                  </p>
                </div>
                <Badge variant="mint">{a.status}</Badge>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-[var(--charcoal)]/55">
                  AI drafts will be labeled as non-authoritative — verify against source.
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PackagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <PackagesBody />
    </Suspense>
  );
}
