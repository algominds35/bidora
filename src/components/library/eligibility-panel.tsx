import { latestGoNoGo } from "@/lib/queries/library";
import type { EligibilityCriterion } from "@/lib/library/eligibility";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { EligibilityActions } from "@/components/library/eligibility-actions";

function statusVariant(status: string) {
  if (status === "satisfied") return "success" as const;
  if (status === "not_applicable") return "muted" as const;
  if (status === "not_satisfied") return "danger" as const;
  if (status === "missing_evidence") return "warn" as const;
  return "warn" as const;
}

type ScorecardShape = {
  criteria?: EligibilityCriterion[];
  mandatoryFailures?: EligibilityCriterion[];
  missingEvidence?: EligibilityCriterion[];
  federalReadiness?: EligibilityCriterion[];
  solicitationSpecific?: EligibilityCriterion[];
  summary?: string;
};

function CriterionList({
  items,
  empty,
}: {
  items: EligibilityCriterion[];
  empty: string;
}) {
  if (items.length === 0) {
    return <p className="text-xs text-[var(--charcoal)]/55">{empty}</p>;
  }
  return (
    <div className="space-y-3">
      {items.map((c) => (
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
    </div>
  );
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
  let missingEvidence: EligibilityCriterion[] = [];
  let federalReadiness: EligibilityCriterion[] = [];
  let solicitationSpecific: EligibilityCriterion[] = [];
  let summary = "";
  if (decision?.scorecard) {
    try {
      const parsed = JSON.parse(decision.scorecard) as ScorecardShape;
      criteria = parsed.criteria || [];
      mandatoryFailures = parsed.mandatoryFailures || [];
      missingEvidence =
        parsed.missingEvidence ||
        criteria.filter((c) => c.status === "missing_evidence");
      federalReadiness =
        parsed.federalReadiness ||
        criteria.filter((c) => c.lane === "federal_readiness");
      solicitationSpecific =
        parsed.solicitationSpecific ||
        criteria.filter((c) => c.lane === "solicitation_specific");
      summary = parsed.summary || decision.rationale || "";
    } catch {
      summary = decision.rationale || "";
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-[var(--charcoal)]/65">
          Federal procurement readiness is separated from solicitation-specific
          mandatory requirements. Missing company fields show as missing
          evidence — not automatic eligibility failures.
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
              <p className="font-medium">Hard blockers (not_satisfied)</p>
              <ul className="mt-2 list-disc pl-5">
                {mandatoryFailures.map((c) => (
                  <li key={c.key}>
                    {c.label}: {c.evidence}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-lg border border-[var(--mint)]/50 bg-[var(--mint)]/20 px-4 py-3 text-sm">
              No hard mandatory failures in the latest scorecard.
            </div>
          )}

          {missingEvidence.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-medium">
                Missing evidence (complete firm profile — not auto-fail)
              </p>
              <ul className="mt-2 list-disc pl-5">
                {missingEvidence.map((c) => (
                  <li key={c.key}>
                    {c.label}: {c.evidence}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Latest decision: {decision.decision}</CardTitle>
              <CardDescription>{summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Federal procurement readiness
                </h4>
                <CriterionList
                  items={federalReadiness}
                  empty="No federal readiness criteria in scorecard."
                />
              </div>
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Solicitation-specific requirements
                </h4>
                <CriterionList
                  items={solicitationSpecific}
                  empty="No solicitation-specific criteria yet — extract requirements first."
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
