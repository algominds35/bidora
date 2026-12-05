import Link from "next/link";
import { latestMatchRun } from "@/lib/queries/library";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MatchRunButton } from "@/components/library/match-run-button";

export function MatchPanel({
  orgId,
  opportunityId,
}: {
  orgId: string;
  opportunityId: string;
}) {
  const data = latestMatchRun(orgId, opportunityId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--charcoal)]/65">
          Structured keyword matching with weighted criterion hits and
          completeness dampening — not invented percentages.
        </p>
        <MatchRunButton opportunityId={opportunityId} />
      </div>

      {!data ? (
        <EmptyState
          title="No match run yet"
          description="Run matching against your project and people library for this solicitation."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Project matches</CardTitle>
              <CardDescription>
                Run{" "}
                {new Date(data.run.createdAt).toLocaleString("en-US", {
                  timeZone: "Europe/Paris",
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.projectMatches.length === 0 ? (
                <p className="text-sm text-[var(--charcoal)]/55">
                  No positive project hits.
                </p>
              ) : (
                data.projectMatches.map((m) => (
                  <div
                    key={m.id}
                    className="border-b border-[var(--forest)]/8 pb-3 last:border-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/projects/${m.projectId}`}
                        className="font-medium hover:underline"
                      >
                        {m.projectName}
                      </Link>
                      <Badge variant="mint">{m.score}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--charcoal)]/65">
                      {m.explanation}
                    </p>
                    {m.isSynthetic ? (
                      <Badge variant="warn" className="mt-1">
                        Synthetic
                      </Badge>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>People matches</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.employeeMatches.length === 0 ? (
                <p className="text-sm text-[var(--charcoal)]/55">
                  No positive people hits.
                </p>
              ) : (
                data.employeeMatches.map((m) => (
                  <div
                    key={m.id}
                    className="border-b border-[var(--forest)]/8 pb-3 last:border-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/people/${m.employeeId}`}
                        className="font-medium hover:underline"
                      >
                        {m.fullName}
                      </Link>
                      <Badge variant="mint">{m.score}</Badge>
                    </div>
                    <p className="text-xs text-[var(--charcoal)]/55">{m.title}</p>
                    <p className="mt-1 text-xs text-[var(--charcoal)]/65">
                      {m.explanation}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
