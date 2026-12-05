import { latestGoNoGo } from "@/lib/queries/library";
import type { EligibilityCriterion } from "@/lib/library/eligibility";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { EligibilityActions } from "@/components/library/eligibility-actions";

function statusVariant(status: string) {
  if (status === "satisfied") return "success" as const;
  if (status === "not_applicable") return "muted" as const;
  if (status === "not_satisfied" || status === "missing_evidence") {
    return "danger" as const;
  }
  return "warn" as const;
}

export function EligibilityPanel({
  orgId,
  opportunityId,
}: {
  orgId: string;
  opportunityId: string;
}) {
  const decision = latestGoNoGo(orgId, opportunityId);
  let criteria: EligibilityCriterion[] = [];
  let mandatoryFailures: EligibilityCriterion[] = [];
  let summary = "";
  if (decision?.scorecard) {
    try {
      const parsed = JSON.parse(decision.scorecard) as {
        criteria?: EligibilityCriterion[];
        mandatoryFailures?: EligibilityCriterion[];
        summary?: string;
      };
      criteria = parsed.criteria || [];
      mandatoryFailures = parsed.mandatoryFailures || [];
      summary = parsed.summary || decision.rationale || "";
    } catch {
      summary = decision.rationale || "";
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-[var(--charcoal)]/65">
          Eligibility uses verified firm profile fields. Mandatory failures and
          missing evidence are listed explicitly — never hidden behind a single
          score.
        </p>
        <EligibilityActions opportunityId={opportunityId} />
      </div>

      {!decision ? (
        <EmptyState
          title="No eligibility scorecard yet"
          description="Generate a draft scorecard from firm profile + solicitation requirements."
        />
      ) : (
        <>
          {mandatoryFailures.length > 0 ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950">
              <p className="font-medium">Mandatory blockers / gaps</p>
              <ul className="mt-2 list-disc pl-5">
                {mandatoryFailures.map((c) => (
                  <li key={c.key}>
                    {c.label}: {c.evidence} ({c.status})
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--mint)]/50 bg-[var(--mint)]/20 px-4 py-3 text-sm">
              No mandatory failures or missing-evidence blockers in the latest
              scorecard.
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Latest decision: {decision.decision}</CardTitle>
              <CardDescription>{summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {criteria.map((c) => (
                <div
                  key={c.key}
                  className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--forest)]/8 pb-3 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {c.label}{" "}
                      <span className="text-xs text-[var(--charcoal)]/50">
                        ({c.category})
                      </span>
                    </p>
                    <p className="text-xs text-[var(--charcoal)]/65">{c.evidence}</p>
                    <p className="text-xs text-[var(--charcoal)]/50">{c.detail}</p>
                  </div>
                  <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
