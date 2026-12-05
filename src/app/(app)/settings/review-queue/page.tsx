import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listReviewQueue } from "@/lib/queries/library";
import { aiConfigured } from "@/lib/auth/config";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ReviewQueuePage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const items = listReviewQueue(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Import review queue
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Labeled imported/heuristic data awaiting human verification. Bidora
          never invents facts into the library.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings">
          Team
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/firm">
          Firm
        </Link>
        <Link className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]" href="/settings/review-queue">
          Review queue
        </Link>
      </div>

      {!aiConfigured() ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          No AI key configured — queue items stay heuristic/CSV labeled for
          manual review.
        </div>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title="Queue empty"
          description="CSV project imports and resume uploads appear here when they need review."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">
                    {item.entityType} · {item.source}
                  </CardTitle>
                  <CardDescription>{item.notes}</CardDescription>
                </div>
                <Badge variant="warn">{item.status}</Badge>
              </CardHeader>
              <CardContent className="text-xs text-[var(--charcoal)]/60">
                {item.entityId ? (
                  <Link
                    className="text-[var(--forest)] underline"
                    href={
                      item.entityType === "employee"
                        ? `/people/${item.entityId}`
                        : `/projects/${item.entityId}`
                    }
                  >
                    Open record
                  </Link>
                ) : null}
                <pre className="mt-2 overflow-x-auto rounded bg-[var(--cloud)] p-2">
                  {item.payload}
                </pre>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
