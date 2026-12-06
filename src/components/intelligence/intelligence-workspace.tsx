import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronRight,
  FileText,
  Plane,
  Share2,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UsFlag } from "@/components/ui/us-flag";
import { AssistantChat } from "@/components/assistant/chat-form";
import { EnsureIntelligenceButton } from "@/components/intelligence/ensure-button";
import { MatchingAssetsTabs } from "@/components/intelligence/matching-assets-tabs";
import { createApplicationFromOpportunity } from "@/lib/applications/actions";
import { isSf330Applicable } from "@/lib/applications/sf330";
import type { IntelligenceSnapshot } from "@/lib/analysis/intelligence-snapshot";

export type IntelligenceTab =
  | "analysis"
  | "requirements"
  | "projects"
  | "personnel"
  | "documents"
  | "sf330"
  | "chat";

function formatMoney(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function isActiveOpportunity(dueAt: string | null) {
  if (!dueAt) return null;
  const t = Date.parse(dueAt);
  if (Number.isNaN(t)) return null;
  return t >= Date.now();
}

function recommendationCopy(snapshot: IntelligenceSnapshot): {
  title: string;
  body: string;
  tone: "go" | "review" | "no";
} {
  const decision = (snapshot.goNoGoDecision || "").toLowerCase();
  const blockers = snapshot.hardBlockers.length;
  const fit = snapshot.scorecards.qualificationFit;

  if (blockers > 0 || decision === "no_go") {
    return {
      title: "Do not pursue yet",
      body:
        snapshot.goNoGoSummary ||
        "Mandatory eligibility blockers must be resolved before a pursuit recommendation.",
      tone: "no",
    };
  }
  if (fit == null && snapshot.requirements.length === 0) {
    return {
      title: "Further review required",
      body: "Insufficient evidence for a qualification recommendation. Refresh analysis or upload the solicitation PDF.",
      tone: "review",
    };
  }
  if (decision === "defer" || decision === "draft" || fit == null) {
    return {
      title: "Further review recommended",
      body:
        snapshot.goNoGoSummary ||
        "Address missing evidence below before committing pursuit hours.",
      tone: "review",
    };
  }
  if (decision === "go" || (fit != null && fit >= 70 && blockers === 0)) {
    return {
      title: "Pursue this opportunity",
      body:
        snapshot.goNoGoSummary ||
        "Qualifications and library matches support a competitive submission. Address remaining evidence gaps before preparing the SF 330.",
      tone: "go",
    };
  }
  return {
    title: "Further review recommended",
    body: snapshot.goNoGoSummary || snapshot.summary,
    tone: "review",
  };
}

function FitRing({ value }: { value: number | null }) {
  const display = value != null ? Math.round(value) : null;
  const pct = display != null ? Math.min(100, Math.max(0, display)) : 0;
  const r = 54;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  return (
    <div className="relative h-[132px] w-[132px] shrink-0">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke="#e8ebe9"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={display == null ? "#d1d5db" : "#22a45a"}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={display == null ? c : offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {display != null ? (
          <>
            <span className="text-[28px] font-semibold tabular-nums leading-none text-[#111827]">
              {display}%
            </span>
            <span className="mt-1 max-w-[5.5rem] text-[10px] leading-tight text-[#6b7280]">
              Qualification fit
            </span>
          </>
        ) : (
          <span className="max-w-[5.5rem] px-1 text-[11px] font-medium leading-snug text-[#6b7280]">
            Insufficient evidence
          </span>
        )}
      </div>
    </div>
  );
}

function CriterionRow({
  label,
  status,
}: {
  label: string;
  status: string;
}) {
  const met = status === "satisfied" || status === "met";
  const action =
    status === "missing_evidence" ||
    status === "not_satisfied" ||
    status === "needs_review" ||
    status === "missing" ||
    status === "partial";
  return (
    <li className="flex items-start justify-between gap-3 border-b border-[#eef0ee] py-2.5 last:border-0">
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
            met
              ? "bg-[#e6f6ec] text-[#0d6b3a]"
              : "bg-[#fff4e5] text-[#b45309]"
          }`}
        >
          {met ? (
            <Check className="h-3 w-3" strokeWidth={3} />
          ) : (
            <AlertTriangle className="h-3 w-3" />
          )}
        </span>
        <span className="text-[13px] leading-snug text-[#1f2937]">{label}</span>
      </div>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
          met
            ? "bg-[#e6f6ec] text-[#0d6b3a]"
            : action
              ? "bg-[#fff4e5] text-[#b45309]"
              : "bg-[#f3f4f6] text-[#6b7280]"
        }`}
      >
        {met ? "Met" : action ? "Action needed" : status}
      </span>
    </li>
  );
}

export function IntelligenceWorkspace({
  snapshot,
  tab,
  opportunities,
  threadId,
  messages,
  orgName,
  isDemo,
}: {
  snapshot: IntelligenceSnapshot;
  tab: IntelligenceTab;
  opportunities: Array<{ id: string; title: string }>;
  threadId: string | null;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    citations: string | null;
    model: string | null;
  }>;
  orgName: string;
  isDemo: boolean;
}) {
  const opp = snapshot.opportunity;
  const active = isActiveOpportunity(opp.dueAt);
  const expired = active === false;
  const rec = recommendationCopy(snapshot);
  const sf330Ok = isSf330Applicable({
    title: opp.title,
    summary: opp.summary,
    noticeType: opp.noticeType,
  });
  const base = `/assistant?opportunityId=${opp.id}`;

  const keyCriteria =
    snapshot.eligibilityCriteria.length > 0
      ? snapshot.eligibilityCriteria.slice(0, 5)
      : snapshot.requirements.slice(0, 5).map((r) => ({
          label: r.label,
          status:
            r.status === "met"
              ? "satisfied"
              : r.status === "missing"
                ? "missing_evidence"
                : "needs_review",
          lane: "solicitation_specific",
          detail: r.detail || "",
          evidence: r.citationText || "",
        }));

  const tabs: Array<{ key: IntelligenceTab; label: string }> = [
    { key: "analysis", label: "Analysis" },
    { key: "requirements", label: "Requirements" },
    {
      key: "projects",
      label: `Projects (${snapshot.projects.length})`,
    },
    {
      key: "personnel",
      label: `Personnel (${snapshot.people.length})`,
    },
    {
      key: "documents",
      label: `Documents (${snapshot.analysisStatus.documentCount})`,
    },
    { key: "sf330", label: "SF 330" },
    { key: "chat", label: "Chat" },
  ];

  return (
    <div className="animate-fade-up space-y-4">
      {/* Breadcrumb + actions */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-[#8a918c]">
            Discover <span className="mx-1 text-[#c4c9c6]">›</span> Opportunity{" "}
            <span className="mx-1 text-[#c4c9c6]">›</span> Bidora Intelligence
          </p>
          <h1 className="mt-1 text-[1.45rem] font-semibold tracking-tight text-[#0f1410] md:text-[1.65rem]">
            {opp.title}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
              <UsFlag className="h-[10px] w-[14px]" />
              SAM.gov
            </span>
            {opp.solicitationNumber || opp.externalId ? (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
                Solicitation: {opp.solicitationNumber || opp.externalId}
              </span>
            ) : null}
            {opp.agency ? (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
                Agency: {opp.agency}
              </span>
            ) : null}
            {opp.noticeType ? (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
                {opp.noticeType}
              </span>
            ) : (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
                A/E Services
              </span>
            )}
            {opp.dueAt ? (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#4b5563]">
                Due:{" "}
                {new Date(opp.dueAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "America/New_York",
                })}
              </span>
            ) : null}
            {active === true ? (
              <span className="rounded-full bg-[#e6f6ec] px-2.5 py-1 text-[11px] font-semibold text-[#0d6b3a]">
                Active
              </span>
            ) : expired ? (
              <span className="rounded-full bg-[#fee2e2] px-2.5 py-1 text-[11px] font-semibold text-[#991b1b]">
                Expired
              </span>
            ) : null}
            {isDemo ? (
              <span className="rounded-full border border-[#e0e3e0] bg-white px-2.5 py-1 text-[11px] text-[#6b7280]">
                Demonstration company · {orgName}
              </span>
            ) : null}
            <Badge variant="outline">{snapshot.analysisStatus.label}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EnsureIntelligenceButton opportunityId={opp.id} />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            tabIndex={-1}
            disabled
            title="Share coming soon"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </Button>
          <Link href={`/opportunities/${opp.id}`}>
            <Button size="sm" variant="outline" className="gap-1.5">
              <Bookmark className="h-3.5 w-3.5" />
              Save to Pipeline
            </Button>
          </Link>
        </div>
      </div>

      {/* Opportunity picker */}
      <form method="get" className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="view" value={tab} />
        <label className="text-[12px] text-[#6b7280]" htmlFor="opp">
          Opportunity
        </label>
        <select
          id="opp"
          name="opportunityId"
          defaultValue={opp.id}
          className="max-w-xl flex-1 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-[13px]"
        >
          {opportunities.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title.slice(0, 100)}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-md bg-[#12382d] px-3 py-1.5 text-[12px] font-medium text-white"
        >
          Open
        </button>
      </form>

      {/* Tabs */}
      <div className="flex gap-5 overflow-x-auto border-b border-[#e5e7eb] text-[13px]">
        {tabs.map((t) => {
          const href = `${base}&view=${t.key}`;
          const on = tab === t.key;
          return (
            <Link
              key={t.key}
              href={href}
              className={
                on
                  ? "whitespace-nowrap border-b-[2.5px] border-[#12382d] pb-2.5 font-semibold text-[#12382d]"
                  : "whitespace-nowrap pb-2.5 text-[#6b7280] hover:text-[#12382d]"
              }
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      {expired ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
          This opportunity appears past its due date. Analysis is still available
          for learning, but do not treat it as an active pursuit.
        </div>
      ) : null}

      {!snapshot.aiKeyPresent ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-950">
          OPENAI_API_KEY is not configured — showing heuristic / stored
          extraction only. This is never labeled as successful AI analysis.
        </div>
      ) : snapshot.analysisStatus.aiExtractCount === 0 &&
        snapshot.analysisStatus.heuristicCount > 0 ? (
        <div className="rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-[13px] text-[#4b5563]">
          OpenAI key is present, but this opportunity still has heuristic rows.
          Use <strong>Refresh analysis</strong> to re-run live extraction.
        </div>
      ) : null}

      {tab === "analysis" ? (
        <AnalysisTab
          snapshot={snapshot}
          rec={rec}
          keyCriteria={keyCriteria}
          sf330Ok={sf330Ok}
          base={base}
        />
      ) : null}

      {tab === "requirements" ? (
        <RequirementsTab snapshot={snapshot} />
      ) : null}

      {tab === "projects" ? (
        <ProjectsTab snapshot={snapshot} />
      ) : null}

      {tab === "personnel" ? (
        <PersonnelTab snapshot={snapshot} />
      ) : null}

      {tab === "documents" ? (
        <DocumentsTab snapshot={snapshot} />
      ) : null}

      {tab === "sf330" ? (
        <Sf330Tab snapshot={snapshot} sf330Ok={sf330Ok} />
      ) : null}

      {tab === "chat" ? (
        <div className="space-y-3">
          <p className="text-[13px] text-[#6b7280]">
            Chat is secondary to structured Analysis. Answers cite verified
            library and solicitation text when available.
          </p>
          <AssistantChat
            opportunityId={opp.id}
            threadId={threadId}
            opportunities={opportunities}
            initialMessages={messages}
          />
        </div>
      ) : null}
    </div>
  );
}

function AnalysisTab({
  snapshot,
  rec,
  keyCriteria,
  sf330Ok,
  base,
}: {
  snapshot: IntelligenceSnapshot;
  rec: { title: string; body: string; tone: "go" | "review" | "no" };
  keyCriteria: Array<{ label: string; status: string }>;
  sf330Ok: boolean;
  base: string;
}) {
  const fit = snapshot.scorecards.qualificationFit;
  const strong = fit != null && fit >= 75 && snapshot.hardBlockers.length === 0;

  return (
    <div className="space-y-4">
      {/* Top: fit + recommendation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-[15px] font-semibold text-[#0f1410]">
            Is this opportunity right for our firm?
          </h2>
          <div className="mt-4 flex items-center gap-5">
            <FitRing value={fit} />
            <div className="min-w-0">
              {strong ? (
                <p className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#0d6b3a]">
                  <Check className="h-4 w-4" strokeWidth={3} />
                  Strong fit
                </p>
              ) : fit == null ? (
                <p className="text-[15px] font-semibold text-[#6b7280]">
                  Insufficient evidence
                </p>
              ) : (
                <p className="text-[15px] font-semibold text-[#b45309]">
                  Partial fit — review gaps
                </p>
              )}
              <p className="mt-2 text-[13px] leading-relaxed text-[#4b5563]">
                {fit == null
                  ? "Qualification percentage is withheld until library matching and requirement evidence exist. Scores are never invented."
                  : strong
                    ? "Your firm meets most requirements with relevant experience, qualified personnel and required licenses — based on verified library data."
                    : snapshot.scorecards.qualificationFitSource}
              </p>
            </div>
          </div>
        </section>

        <section
          className={`rounded-xl border p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${
            rec.tone === "go"
              ? "border-[#cfead9] bg-[#f3faf6]"
              : rec.tone === "no"
                ? "border-rose-200 bg-rose-50"
                : "border-amber-200 bg-amber-50/60"
          }`}
        >
          <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-[#12382d]">
            <Sparkles className="h-3.5 w-3.5" />
            Bidora Recommendation
          </p>
          <h2
            className={`mt-2 text-[1.35rem] font-semibold tracking-tight ${
              rec.tone === "go"
                ? "text-[#12382d]"
                : rec.tone === "no"
                  ? "text-rose-950"
                  : "text-amber-950"
            }`}
          >
            {rec.title}
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#374151]">
            {rec.body}
          </p>
          <p className="mt-3 text-[11px] text-[#6b7280]">
            Recommendation is not a win-probability forecast. Mandatory failures
            always override a high match score.
          </p>
        </section>
      </div>

      {/* Middle: requirements + matching assets */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-[15px] font-semibold text-[#0f1410]">
            Do we meet the key requirements?
          </h2>
          {keyCriteria.length === 0 ? (
            <p className="mt-3 text-[13px] text-[#6b7280]">
              No requirements assessed yet. Refresh analysis or upload a
              solicitation document.
            </p>
          ) : (
            <ul className="mt-2">
              {keyCriteria.map((c) => (
                <CriterionRow
                  key={c.label}
                  label={c.label}
                  status={c.status}
                />
              ))}
            </ul>
          )}
          <Link
            href={`${base}&view=requirements`}
            className="mt-3 inline-flex text-[13px] font-medium text-[#12382d] hover:underline"
          >
            View all requirements ({snapshot.requirements.length}) →
          </Link>
        </section>

        <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-[15px] font-semibold text-[#0f1410]">
            Which projects and personnel should we use?
          </h2>
          <MatchingAssetsTabs
            projects={snapshot.projects}
            people={snapshot.people}
            projectsHref={`${base}&view=projects`}
            peopleHref={`${base}&view=personnel`}
          />
        </section>
      </div>

      {/* Missing evidence strip */}
      {(snapshot.missingEvidence.length > 0 ||
        snapshot.hardBlockers.length > 0) && (
        <section className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
          <h2 className="text-[14px] font-semibold text-amber-950">
            What information is missing?
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-amber-950/90">
            {snapshot.hardBlockers.map((m) => (
              <li key={`b-${m}`}>
                <strong>Blocker:</strong> {m}
              </li>
            ))}
            {snapshot.missingEvidence.slice(0, 6).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Next steps */}
      <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h2 className="text-[15px] font-semibold text-[#0f1410]">
          What should we do next?
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-stretch">
          <div className="rounded-lg bg-[#12382d] p-4 text-white">
            <FileText className="h-5 w-5 opacity-90" />
            <p className="mt-2 text-[14px] font-semibold">Prepare SF 330</p>
            <p className="mt-1 text-[12px] text-white/75">
              {sf330Ok
                ? "Generate a draft using verified library data"
                : "Not applicable for this notice type"}
            </p>
            {sf330Ok ? (
              snapshot.applicationId ? (
                <Link
                  href={`/packages/${snapshot.applicationId}`}
                  className="mt-3 inline-flex text-[12px] font-medium text-[#b8f0c8] hover:underline"
                >
                  Open draft →
                </Link>
              ) : (
                <form
                  action={createApplicationFromOpportunity.bind(
                    null,
                    snapshot.opportunity.id,
                  )}
                  className="mt-3"
                >
                  <button
                    type="submit"
                    className="text-[12px] font-medium text-[#b8f0c8] hover:underline"
                  >
                    Create draft →
                  </button>
                </form>
              )
            ) : null}
          </div>
          <div className="hidden items-center justify-center text-[#c4c9c6] md:flex">
            <ChevronRight className="h-5 w-5" />
          </div>
          <div className="rounded-lg border border-[#e5e7eb] bg-[#fafafa] p-4">
            <Upload className="h-5 w-5 text-[#12382d]" />
            <p className="mt-2 text-[14px] font-semibold text-[#0f1410]">
              Add / review evidence
            </p>
            <p className="mt-1 text-[12px] text-[#6b7280]">
              Insurance, SAM.gov, licenses
            </p>
            <Link
              href={`/opportunities/${snapshot.opportunity.id}?tab=documents`}
              className="mt-3 inline-flex text-[12px] font-medium text-[#12382d] hover:underline"
            >
              Open documents →
            </Link>
          </div>
          <div className="hidden items-center justify-center text-[#c4c9c6] md:flex">
            <ChevronRight className="h-5 w-5" />
          </div>
          <div className="rounded-lg border border-[#e5e7eb] bg-[#fafafa] p-4">
            <Plane className="h-5 w-5 text-[#12382d]" />
            <p className="mt-2 text-[14px] font-semibold text-[#0f1410]">
              Finalize &amp; submit
            </p>
            <p className="mt-1 text-[12px] text-[#6b7280]">
              Export, review and submit outside Bidora
            </p>
            {snapshot.applicationId ? (
              <Link
                href={`/packages/${snapshot.applicationId}?tab=export`}
                className="mt-3 inline-flex text-[12px] font-medium text-[#12382d] hover:underline"
              >
                Export package →
              </Link>
            ) : (
              <p className="mt-3 text-[11px] text-[#9ca3af]">
                Create an SF 330 draft first
              </p>
            )}
          </div>
        </div>
        <p className="mt-3 text-[11px] text-[#6b7280]">
          Bidora never automatically submits applications to the government.
        </p>
      </section>
    </div>
  );
}

function RequirementsTab({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  return (
    <section className="rounded-xl border border-[#e5e7eb] bg-white p-5">
      <h2 className="text-[15px] font-semibold">Requirements &amp; citations</h2>
      <p className="mt-1 text-[13px] text-[#6b7280]">
        Every extracted requirement includes a source citation when available.
        Extraction mode: {snapshot.analysisStatus.label}.
      </p>
      {snapshot.requirements.length === 0 ? (
        <p className="mt-4 text-[13px] text-[#6b7280]">
          No requirements yet. Refresh analysis or upload a solicitation PDF on
          Documents.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-[13px]">
            <thead className="text-[#6b7280]">
              <tr className="border-b border-[#e5e7eb]">
                <th className="py-2 pr-3 font-medium">Requirement</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Source</th>
                <th className="py-2 font-medium">Citation</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.requirements.map((r) => (
                <tr key={r.id} className="border-b border-[#eef0ee]">
                  <td className="py-3 pr-3 align-top">
                    <div className="font-medium text-[#111827]">{r.label}</div>
                    <div className="text-[12px] text-[#6b7280]">
                      {r.category}
                      {r.isKnockout ? " · knockout" : ""}
                    </div>
                  </td>
                  <td className="py-3 pr-3 align-top">
                    <span className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[11px]">
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 align-top text-[12px] text-[#6b7280]">
                    {r.source}
                  </td>
                  <td className="py-3 align-top text-[12px] text-[#374151]">
                    {r.citationText
                      ? `“${r.citationText.slice(0, 180)}${r.citationText.length > 180 ? "…" : ""}”`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ProjectsTab({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  return (
    <section className="rounded-xl border border-[#e5e7eb] bg-white p-5">
      <h2 className="text-[15px] font-semibold">Recommended projects</h2>
      <p className="mt-1 text-[13px] text-[#6b7280]">
        Matched against this firm&apos;s verified project library only — never
        another tenant.
      </p>
      {snapshot.projects.length === 0 ? (
        <p className="mt-4 text-[13px] text-[#6b7280]">
          No project matches yet. Add verified projects, then refresh analysis.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {snapshot.projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="flex gap-3 rounded-lg border border-[#e5e7eb] p-3 hover:bg-[#fafafa]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.coverImageUrl || "/demo/projects/civic-campus.svg"}
                  alt=""
                  className="h-16 w-20 rounded object-cover ring-1 ring-black/5"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[#111827]">{p.name}</p>
                  <p className="text-[12px] text-[#6b7280]">
                    {[
                      formatMoney(p.constructionCost),
                      p.completionYear,
                      p.ownerClient,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-1 text-[12px] text-[#4b5563]">
                    {p.explanation || `${Math.round(p.score)}% relevance`}
                  </p>
                  <span className="mt-1.5 inline-flex rounded-full bg-[#e6f6ec] px-2 py-0.5 text-[11px] font-medium text-[#0d6b3a]">
                    Relevant experience
                  </span>
                </div>
                <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-[#9ca3af]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PersonnelTab({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  return (
    <section className="rounded-xl border border-[#e5e7eb] bg-white p-5">
      <h2 className="text-[15px] font-semibold">Recommended personnel</h2>
      <p className="mt-1 text-[13px] text-[#6b7280]">
        Based on verified licenses, experience, and project history in this
        workspace.
      </p>
      {snapshot.people.length === 0 ? (
        <p className="mt-4 text-[13px] text-[#6b7280]">
          No personnel matches yet.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {snapshot.people.map((p) => (
            <li key={p.id}>
              <Link
                href={`/people/${p.id}`}
                className="flex items-center gap-3 rounded-lg border border-[#e5e7eb] p-3 hover:bg-[#fafafa]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.photoUrl || "/demo/people/jordan-blake.svg"}
                  alt=""
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-white"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[#111827]">{p.fullName}</p>
                  <p className="text-[12px] text-[#6b7280]">
                    {[p.title, p.yearsExperience != null ? `${p.yearsExperience} yrs` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-1 text-[12px] text-[#4b5563]">
                    {p.explanation || `${Math.round(p.score)}% match`}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#9ca3af]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DocumentsTab({ snapshot }: { snapshot: IntelligenceSnapshot }) {
  return (
    <section className="rounded-xl border border-[#e5e7eb] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">Solicitation documents</h2>
          <p className="mt-1 text-[13px] text-[#6b7280]">
            Original notice text and fetched/uploaded PDFs. Citations stay
            linked from Requirements.
          </p>
        </div>
        <Link href={`/opportunities/${snapshot.opportunity.id}?tab=documents`}>
          <Button size="sm" variant="outline">
            Manage uploads
          </Button>
        </Link>
      </div>
      <div className="mt-4 space-y-4">
        {snapshot.sourcePanels.map((panel) => (
          <div
            key={panel.id}
            className="overflow-hidden rounded-lg border border-[#e5e7eb]"
          >
            <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#fafafa] px-3 py-2">
              <p className="text-[13px] font-medium">{panel.title}</p>
              <Badge variant="muted">
                {panel.kind}
                {panel.parseStatus ? ` · ${panel.parseStatus}` : ""}
              </Badge>
            </div>
            <div className="max-h-80 space-y-2 overflow-auto p-3">
              {panel.excerpts.map((ex) => (
                <pre
                  key={ex.id}
                  className={`whitespace-pre-wrap rounded-md border px-3 py-2 text-[12px] leading-relaxed ${
                    ex.highlight
                      ? "border-[#12382d]/25 bg-[#f3faf6]"
                      : "border-[#eef0ee] bg-white"
                  }`}
                >
                  {ex.text}
                </pre>
              ))}
            </div>
          </div>
        ))}
        {snapshot.opportunity.sourceUrl ? (
          <a
            href={snapshot.opportunity.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex text-[13px] text-[#12382d] underline"
          >
            Open source notice on SAM.gov
          </a>
        ) : null}
      </div>
    </section>
  );
}

function Sf330Tab({
  snapshot,
  sf330Ok,
}: {
  snapshot: IntelligenceSnapshot;
  sf330Ok: boolean;
}) {
  return (
    <section className="rounded-xl border border-[#e5e7eb] bg-white p-5">
      <h2 className="text-[15px] font-semibold">SF 330 application draft</h2>
      {!sf330Ok ? (
        <p className="mt-3 text-[13px] text-[#6b7280]">
          This solicitation does not appear to require an SF 330 / A&amp;E
          qualifications package. Bidora will not create a misleading draft.
        </p>
      ) : snapshot.applicationId ? (
        <div className="mt-3 space-y-3">
          <p className="text-[13px] text-[#4b5563]">
            A draft package exists. Review, edit, and approve before export —
            Bidora never auto-submits.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/packages/${snapshot.applicationId}`}>
              <Button size="sm">Open SF 330 draft</Button>
            </Link>
            <Link href={`/packages/${snapshot.applicationId}?tab=compliance`}>
              <Button size="sm" variant="outline">
                Compliance
              </Button>
            </Link>
            <Link href={`/packages/${snapshot.applicationId}?tab=export`}>
              <Button size="sm" variant="outline">
                Export
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-[13px] text-[#4b5563]">
            Generate a structured SF 330 draft from recommended projects and
            personnel. Missing fields will be highlighted for review.
          </p>
          <form
            action={createApplicationFromOpportunity.bind(
              null,
              snapshot.opportunity.id,
            )}
          >
            <Button type="submit" size="sm">
              Create SF 330 draft
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}
