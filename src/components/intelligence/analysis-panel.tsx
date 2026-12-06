import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IntelligenceSnapshot } from "@/lib/analysis/intelligence-snapshot";
import { createApplicationFromOpportunity } from "@/lib/applications/actions";
import { EnsureIntelligenceButton } from "@/components/intelligence/ensure-button";

function StatusBadge({ status }: { status: string }) {
  if (status === "met") return <Badge variant="mint">Met</Badge>;
  if (status === "partial") return <Badge variant="outline">Partial</Badge>;
  if (status === "missing") return <Badge variant="warn">Missing</Badge>;
  return <Badge variant="muted">Unknown</Badge>;
}

export function IntelligenceAnalysisPanel({
  snapshot,
  showChatLink = true,
}: {
  snapshot: IntelligenceSnapshot;
  showChatLink?: boolean;
}) {
  const opp = snapshot.opportunity;
  const primaryDoc =
    snapshot.sourcePanels.find((p) => p.kind === "document") ||
    snapshot.sourcePanels[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">
            Bidora Intelligence
          </p>
          <h2 className="text-[1.15rem] font-semibold tracking-tight text-[var(--charcoal)]">
            {opp.title}
          </h2>
          <p className="max-w-3xl text-[13px] text-[var(--muted)]">
            Analysis is grounded in the selected solicitation and the firm&apos;s
            verified library (projects, people, licenses, and documents). Scores
            and requirements are never invented.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="mint">{snapshot.analysisStatus.label}</Badge>
            {snapshot.aiKeyPresent ? (
              <Badge variant="outline">Citations enabled</Badge>
            ) : (
              <Badge variant="warn">Heuristic / retrieval only</Badge>
            )}
            {snapshot.classification.labels.map((l) => (
              <Badge key={l} variant="muted">
                {l}
              </Badge>
            ))}
          </div>
        </div>
        <EnsureIntelligenceButton opportunityId={opp.id} />
      </div>

      {/* Sticky source pane stays visible while analysis scrolls */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:items-start">
        <section className="flex min-h-[28rem] flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] xl:sticky xl:top-4 xl:max-h-[calc(100vh-6rem)]">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-3 py-2">
            <select
              className="max-w-full flex-1 truncate rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-[12px]"
              defaultValue={primaryDoc?.id}
              aria-label="Source document"
              disabled
            >
              {snapshot.sourcePanels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {p.parseStatus ? ` · ${p.parseStatus}` : ""}
                </option>
              ))}
            </select>
            <Badge variant="outline">Document</Badge>
            <Badge variant="muted">
              Citations {snapshot.requirements.filter((r) => r.citationText).length}
            </Badge>
            <Badge variant="muted">Key terms</Badge>
          </div>
          <div className="flex-1 space-y-3 overflow-auto p-3">
            {(primaryDoc?.excerpts || []).map((ex) => (
              <div
                key={ex.id}
                className={`rounded-lg border px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap ${
                  ex.highlight
                    ? "border-[var(--forest)]/30 bg-[var(--forest)]/5 text-[var(--charcoal)]"
                    : "border-[var(--border)] bg-white text-[var(--charcoal)]/80"
                }`}
              >
                {ex.text}
              </div>
            ))}
            {opp.sourceUrl ? (
              <a
                href={opp.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-block text-[12px] text-[var(--forest)] underline"
              >
                Open source notice
              </a>
            ) : null}
            <p className="text-[11px] text-[var(--muted)]">
              Manual upload remains available on the opportunity Documents tab
              when automatic retrieval is unavailable.
            </p>
          </div>
        </section>

        <section className="min-h-0 space-y-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
              Opportunity overview
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
              <div>
                <dt className="text-[var(--muted)]">Source</dt>
                <dd>{opp.sourceId}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Notice #</dt>
                <dd className="truncate">{opp.solicitationNumber || opp.externalId || "—"}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Deadline</dt>
                <dd>
                  {opp.dueAt
                    ? new Date(opp.dueAt).toLocaleDateString("en-US", {
                        timeZone: "Europe/Paris",
                      })
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Location</dt>
                <dd>{opp.location || "—"}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Stage</dt>
                <dd>{opp.stage}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Agency</dt>
                <dd className="truncate">{opp.agency || "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ScoreCard
              label="Qualification fit"
              value={
                snapshot.scorecards.qualificationFit != null
                  ? `${Math.round(snapshot.scorecards.qualificationFit)}%`
                  : "n/a"
              }
              hint={
                snapshot.scorecards.qualificationFit == null
                  ? "Insufficient evidence"
                  : snapshot.scorecards.qualificationFitSource
              }
            />
            <ScoreCard
              label="Mandatory criteria"
              value={
                snapshot.scorecards.mandatoryTotal > 0
                  ? `${snapshot.scorecards.mandatoryMet}/${snapshot.scorecards.mandatoryTotal}`
                  : "—"
              }
              hint="Solicitation-specific KO / mandatory only"
            />
            <ScoreCard
              label="Matching projects"
              value={String(snapshot.scorecards.matchingProjects)}
              hint="Stored library match run"
            />
            <ScoreCard
              label="Qualified people"
              value={String(snapshot.scorecards.qualifiedPeople)}
              hint="Stored employee match run"
            />
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
              Analysis summary
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--charcoal)]/80">
              {snapshot.summary}
            </p>
            {snapshot.goNoGoDecision ? (
              <p className="mt-2 text-[12px] text-[var(--muted)]">
                Go/No-Go draft: <strong>{snapshot.goNoGoDecision}</strong>
                {snapshot.goNoGoSummary ? ` — ${snapshot.goNoGoSummary}` : ""}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
              Requirements
            </h3>
            {snapshot.requirements.length === 0 ? (
              <p className="mt-2 text-[12px] text-[var(--muted)]">
                No extracted requirements yet. Refresh analysis or upload a
                solicitation document.
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-left text-[12px]">
                  <thead className="text-[var(--muted)]">
                    <tr className="border-b border-[var(--border)]">
                      <th className="py-1.5 pr-2 font-medium">Requirement</th>
                      <th className="py-1.5 pr-2 font-medium">Status</th>
                      <th className="py-1.5 font-medium">Citation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.requirements.slice(0, 16).map((r) => (
                      <tr key={r.id} className="border-b border-[var(--border)]/70">
                        <td className="py-2 pr-2 align-top">
                          <div className="font-medium text-[var(--charcoal)]">
                            {r.label}
                            {r.isKnockout ? (
                              <span className="ml-1 text-[var(--warn,#b45309)]">
                                KO
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[var(--muted)]">
                            {r.category} · {r.source}
                          </div>
                        </td>
                        <td className="py-2 pr-2 align-top">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="py-2 align-top text-[var(--charcoal)]/70">
                          {r.citationText
                            ? `“${r.citationText.slice(0, 120)}${r.citationText.length > 120 ? "…" : ""}”`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
                Recommended projects
              </h3>
              {snapshot.projects.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--muted)]">
                  No verified project matches. Add Projects library rows, then
                  refresh analysis.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {snapshot.projects.map((p) => (
                    <li key={p.id} className="text-[12px]">
                      <Link
                        href={`/projects/${p.id}`}
                        className="font-medium text-[var(--forest)] hover:underline"
                      >
                        {p.name}
                      </Link>
                      <span className="text-[var(--muted)]">
                        {" "}
                        · {Math.round(p.score)}% match
                      </span>
                      {p.explanation ? (
                        <p className="text-[var(--charcoal)]/65">{p.explanation}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <h3 className="text-[13px] font-semibold text-[var(--charcoal)]">
                Recommended personnel
              </h3>
              {snapshot.people.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--muted)]">
                  No verified people matches yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {snapshot.people.map((p) => (
                    <li key={p.id} className="text-[12px]">
                      <Link
                        href={`/people/${p.id}`}
                        className="font-medium text-[var(--forest)] hover:underline"
                      >
                        {p.fullName}
                      </Link>
                      {p.title ? (
                        <span className="text-[var(--muted)]"> · {p.title}</span>
                      ) : null}
                      <span className="text-[var(--muted)]">
                        {" "}
                        · {Math.round(p.score)}%
                      </span>
                      {p.explanation ? (
                        <p className="text-[var(--charcoal)]/65">{p.explanation}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3">
            <h3 className="text-[13px] font-semibold text-amber-950">
              Missing evidence
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-amber-950/90">
              {(snapshot.missingEvidence.length
                ? snapshot.missingEvidence
                : ["No missing-evidence gaps listed."]
              ).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            {snapshot.hardBlockers && snapshot.hardBlockers.length > 0 ? (
              <>
                <h3 className="mt-3 text-[13px] font-semibold text-rose-950">
                  Hard blockers
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-rose-950/90">
                  {snapshot.hardBlockers.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--cloud)] px-3 py-2 text-[11px] text-[var(--muted)]">
            Guardrails: Bidora Intelligence does not invent qualifications or
            requirements. Every extraction cites source text when available;
            fit scores come only from stored library match runs or verified
            eligibility.
          </div>

          <div className="flex flex-wrap gap-2">
            {snapshot.applicationId ? (
              <Link href={`/packages/${snapshot.applicationId}`}>
                <Button size="sm">Prepare SF 330</Button>
              </Link>
            ) : (
              <form action={createApplicationFromOpportunity.bind(null, opp.id)}>
                <Button type="submit" size="sm">
                  Prepare SF 330
                </Button>
              </form>
            )}
            {snapshot.applicationId ? (
              <>
                <Link href={`/packages/${snapshot.applicationId}?tab=compliance`}>
                  <Button size="sm" variant="outline">
                    Compliance review
                  </Button>
                </Link>
                <Link href={`/packages/${snapshot.applicationId}?tab=export`}>
                  <Button size="sm" variant="outline">
                    Export package
                  </Button>
                </Link>
              </>
            ) : null}
            {snapshot.nextActions
              .filter(
                (a) =>
                  a.label !== "Prepare SF 330" &&
                  a.label !== "Compliance review" &&
                  a.label !== "Export package",
              )
              .slice(0, 4)
              .map((a) => (
                <Link key={a.href + a.label} href={a.href}>
                  <Button size="sm" variant={a.primary ? "default" : "outline"}>
                    {a.label}
                  </Button>
                </Link>
              ))}
            {showChatLink ? (
              <Link href={`/assistant?opportunityId=${opp.id}&view=chat`}>
                <Button size="sm" variant="outline">
                  Open chat
                </Button>
              </Link>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function ScoreCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <p className="text-[11px] text-[var(--muted)]">{label}</p>
      <p className="mt-0.5 text-[1.15rem] font-semibold tabular-nums text-[var(--charcoal)]">
        {value}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[var(--muted)]">
        {hint}
      </p>
    </div>
  );
}
