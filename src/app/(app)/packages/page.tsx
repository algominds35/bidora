import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  startDemoApplicationPath,
} from "@/lib/applications/actions";
import { listApplications } from "@/lib/queries/applications";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function PackagesBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const rows = listApplications(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Packages
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            SF 330 application workspaces — populate, compliance, approve, export.
          </p>
        </div>
        {session.isDemo ? (
          <form action={startDemoApplicationPath}>
            <Button type="submit">Start Northridge demo path</Button>
          </form>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No packages yet"
          description="Open a Go opportunity and create an SF 330 application, or run the Northridge demo path."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <Link key={a.id} href={`/packages/${a.id}`} className="block">
              <Card className="transition-colors hover:border-[var(--mint)]/50">
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">{a.title}</CardTitle>
                    <p className="text-xs text-[var(--charcoal)]/55">
                      {a.formType.toUpperCase()}
                      {a.opportunityTitle
                        ? ` · ${a.opportunityTitle.slice(0, 48)}`
                        : ""}
                      {a.dueAt
                        ? ` · due ${new Date(a.dueAt).toLocaleDateString("en-US", { timeZone: "Europe/Paris" })}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {a.isSynthetic ? (
                      <Badge variant="warn">Synthetic</Badge>
                    ) : null}
                    <Badge variant="mint">{a.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[var(--charcoal)]/55">
                    Qualifications and signatures are never fabricated — exports
                    leave signature blocks blank.
                  </p>
                </CardContent>
              </Card>
            </Link>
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
