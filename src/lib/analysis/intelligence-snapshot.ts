/**
 * Bidora Intelligence — verified snapshot for an opportunity.
 * Composes existing extract / match / eligibility / docs / jobs.
 * Never invents scores, requirements, or qualifications.
 */
import { and, desc, eq } from "drizzle-orm";
import { openaiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  documentChunks,
  documents,
  jobs,
  opportunities,
} from "@/lib/db/schema";
import { evaluateEligibility } from "@/lib/library/eligibility";
import {
  latestGoNoGo,
  latestMatchRun,
  getFirmProfile,
} from "@/lib/queries/library";
import { isSf330Applicable } from "@/lib/applications/sf330";
import { listOpportunityRequirements } from "@/lib/queries/opportunities";
import { listApplications } from "@/lib/queries/applications";
import { resolveDemoProjectCoverUrl } from "@/lib/demo/project-images";

export type IntelligenceRequirement = {
  id: string;
  category: string;
  label: string;
  detail: string | null;
  isKnockout: boolean;
  source: string;
  citationText: string | null;
  confidence: number | null;
  status: "met" | "partial" | "missing" | "unknown";
};

export type IntelligenceSnapshot = {
  opportunity: {
    id: string;
    title: string;
    agency: string | null;
    location: string | null;
    dueAt: string | null;
    stage: string;
    noticeType: string | null;
    solicitationNumber: string | null;
    setAside: string | null;
    naics: string | null;
    summary: string | null;
    sourceUrl: string | null;
    fitScore: number | null;
    sourceId: string;
    externalId: string;
  };
  classification: {
    noticeType: string | null;
    setAside: string | null;
    naics: string | null;
    stage: string;
    labels: string[];
  };
  aiKeyPresent: boolean;
  analysisStatus: {
    label: string;
    requirementsCount: number;
    aiExtractCount: number;
    heuristicCount: number;
    analyzeJobsQueued: number;
    analyzeJobsSucceeded: number;
    hasMatchRun: boolean;
    hasGoNoGo: boolean;
    documentCount: number;
    parsedDocumentCount: number;
  };
  scorecards: {
    qualificationFit: number | null;
    qualificationFitSource: string;
    mandatoryMet: number;
    mandatoryTotal: number;
    matchingProjects: number;
    qualifiedPeople: number;
  };
  summary: string;
  requirements: IntelligenceRequirement[];
  projects: Array<{
    id: string;
    name: string;
    score: number;
    explanation: string;
    typology: string | null;
    disciplines: string[];
    scopeSummary: string | null;
    firmRole: string | null;
    squareFootage: number | null;
    locationLabel: string | null;
    coverImageUrl: string | null;
    constructionCost: number | null;
    completionYear: number | null;
    ownerClient: string | null;
    isSynthetic: boolean;
    hitDetails: string[];
  }>;
  people: Array<{
    id: string;
    fullName: string;
    title: string | null;
    score: number;
    explanation: string;
    photoUrl: string | null;
    yearsExperience: number | null;
    disciplines: string[];
    licenses: string[];
    resumeSummary: string | null;
    isSynthetic: boolean;
    hitDetails: string[];
  }>;
  eligibilityCriteria: Array<{
    label: string;
    status: string;
    lane: string;
    detail: string;
    evidence: string;
  }>;
  missingEvidence: string[];
  hardBlockers: string[];
  sourcePanels: Array<{
    id: string;
    title: string;
    kind: "notice" | "document";
    parseStatus?: string;
    excerpts: Array<{ id: string; text: string; highlight?: boolean }>;
  }>;
  nextActions: Array<{ label: string; href: string; primary?: boolean }>;
  applicationId: string | null;
  goNoGoDecision: string | null;
  goNoGoSummary: string | null;
};

function dedupeByKey<T>(rows: T[], keyFn: (row: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const key = keyFn(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

function parseJsonStringList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.map(String).filter(Boolean);
  } catch {
    /* fall through */
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseHitDetails(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as Array<{ detail?: string; weight?: number }>;
    if (!Array.isArray(v)) return [];
    return v
      .filter((h) => h && (h.weight == null || h.weight > 0) && h.detail)
      .map((h) => String(h.detail));
  } catch {
    return [];
  }
}

function parseLicenseLabels(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as Array<{ type?: string; state?: string }>;
    if (!Array.isArray(v)) return [];
    return v
      .map((l) => [l.type, l.state].filter(Boolean).join(" ").trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function parseScorecard(raw: string | null | undefined): {
  mandatoryFailures?: Array<{
    label?: string;
    detail?: string;
    status?: string;
  }>;
  missingEvidence?: Array<{ label?: string; detail?: string; status?: string }>;
  criteria?: Array<{
    status?: string;
    label?: string;
    detail?: string;
    category?: string;
    lane?: string;
  }>;
  summary?: string;
  canRecommendGo?: boolean;
} | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as {
      mandatoryFailures?: Array<{
        label?: string;
        detail?: string;
        status?: string;
      }>;
      missingEvidence?: Array<{
        label?: string;
        detail?: string;
        status?: string;
      }>;
      criteria?: Array<{
        status?: string;
        label?: string;
        detail?: string;
        category?: string;
        lane?: string;
      }>;
      summary?: string;
      canRecommendGo?: boolean;
    };
  } catch {
    return null;
  }
}

/** Build a verified intelligence snapshot (read-only assembly). */
export function getBidoraIntelligenceSnapshot(
  orgId: string,
  opportunityId: string,
): IntelligenceSnapshot | null {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (!opp) return null;

  const requirements = listOpportunityRequirements(orgId, opportunityId);
  const match = latestMatchRun(orgId, opportunityId);
  const goNoGo = latestGoNoGo(orgId, opportunityId);
  const firm = getFirmProfile(orgId);
  const docs = db
    .select()
    .from(documents)
    .where(
      and(eq(documents.orgId, orgId), eq(documents.opportunityId, opportunityId)),
    )
    .orderBy(desc(documents.createdAt))
    .all();

  const analyzeJobs = db
    .select()
    .from(jobs)
    .where(and(eq(jobs.orgId, orgId), eq(jobs.kind, "opportunity_analyze")))
    .all()
    .filter((j) => j.inputRef === opportunityId);

  const liveEligibility =
    firm.org &&
    evaluateEligibility(
      {
        name: firm.org.name,
        uei: firm.org.uei,
        cageCode: firm.org.cageCode,
        samRegistrationStatus: firm.org.samRegistrationStatus,
        samExpiration: firm.org.samExpiration,
        certifications: firm.org.certifications,
        insurance: firm.org.insurance,
        authorizedReps: firm.org.authorizedReps,
        disciplines: firm.org.disciplines,
        primaryNaics: firm.org.primaryNaics,
      },
      {
        title: opp.title,
        setAside: opp.setAside,
        naics: opp.naics,
        summary: opp.summary,
        requirements: requirements.map((r) => ({
          category: r.category,
          label: r.label,
          detail: r.detail,
          isKnockout: Boolean(r.isKnockout),
        })),
      },
    );

  const scorecard =
    parseScorecard(goNoGo?.scorecard) ||
    (liveEligibility
      ? {
          mandatoryFailures: liveEligibility.mandatoryFailures,
          criteria: liveEligibility.criteria,
          summary: liveEligibility.summary,
          canRecommendGo: liveEligibility.canRecommendGo,
        }
      : null);

  const failLabels = new Set(
    (scorecard?.mandatoryFailures || [])
      .map((f) => (f.label || "").toLowerCase())
      .filter(Boolean),
  );
  const missingCriteria = (scorecard?.criteria || []).filter(
    (c) =>
      c.status === "missing_evidence" ||
      c.status === "not_satisfied" ||
      c.status === "needs_review",
  );

  const reqRows: IntelligenceRequirement[] = requirements.map((r) => {
    const labelKey = r.label.toLowerCase();
    const hit = (scorecard?.criteria || []).find(
      (c) => (c.label || "").toLowerCase() === labelKey,
    );
    let status: IntelligenceRequirement["status"] = "unknown";
    if (hit?.status === "satisfied") status = "met";
    else if (hit?.status === "needs_review") status = "partial";
    else if (
      hit?.status === "missing_evidence" ||
      hit?.status === "not_satisfied" ||
      failLabels.has(labelKey)
    )
      status = "missing";
    return {
      id: r.id,
      category: r.category,
      label: r.label,
      detail: r.detail,
      isKnockout: Boolean(r.isKnockout),
      source: r.source,
      citationText: r.citationText,
      confidence: r.confidence,
      status,
    };
  });

  // Score mandatory from solicitation-specific lane (not federal readiness gaps).
  const solicitationMandatory = (scorecard?.criteria || []).filter(
    (c) =>
      c.category === "mandatory" &&
      (c.lane === "solicitation_specific" || !c.lane),
  );
  const mandatoryTotal =
    solicitationMandatory.length > 0
      ? solicitationMandatory.length
      : reqRows.filter((r) => r.isKnockout).length;
  const mandatoryMet =
    solicitationMandatory.length > 0
      ? solicitationMandatory.filter((c) => c.status === "satisfied").length
      : reqRows.filter((r) => r.isKnockout && r.status === "met").length;

  const hardBlockers: string[] = [];
  for (const f of scorecard?.mandatoryFailures || []) {
    const line = [f.label, f.detail].filter(Boolean).join(" — ");
    if (line) hardBlockers.push(line);
  }

  const missingEvidence: string[] = [];
  const gaps =
    scorecard?.missingEvidence ||
    (scorecard?.criteria || []).filter((c) => c.status === "missing_evidence");
  for (const c of gaps) {
    const line = [c.label, c.detail].filter(Boolean).join(" — ");
    if (line && !missingEvidence.includes(line)) missingEvidence.push(line);
  }
  for (const c of missingCriteria) {
    if (c.status === "not_satisfied") continue; // hard blockers listed separately
    const line = [c.label, c.detail].filter(Boolean).join(" — ");
    if (line && !missingEvidence.includes(line) && !hardBlockers.includes(line)) {
      missingEvidence.push(line);
    }
  }
  if (requirements.length === 0) {
    missingEvidence.push(
      "No extracted requirements yet — Sync/analyze notice text or upload a solicitation PDF.",
    );
  }
  if (!match) {
    missingEvidence.push(
      "No library match run yet — Bidora Intelligence will run matching when Projects/Personnel exist.",
    );
  }
  if (docs.length === 0) {
    missingEvidence.push(
      "No solicitation document on file — automatic fetch may be unavailable; use manual upload.",
    );
  }

  const sourcePanels: IntelligenceSnapshot["sourcePanels"] = [
    {
      id: "notice",
      title: "SAM.gov notice text",
      kind: "notice",
      excerpts: [
        {
          id: "summary",
          text: [opp.title, opp.agency, opp.noticeType, opp.summary]
            .filter(Boolean)
            .join("\n\n")
            .slice(0, 8000) || "No notice summary stored.",
          highlight: Boolean(opp.summary),
        },
      ],
    },
  ];

  for (const d of docs.slice(0, 5)) {
    const chunks = db
      .select()
      .from(documentChunks)
      .where(
        and(
          eq(documentChunks.orgId, orgId),
          eq(documentChunks.documentId, d.id),
        ),
      )
      .all()
      .slice(0, 8);
    const citeSet = new Set(
      requirements
        .map((r) => r.citationText)
        .filter((t): t is string => Boolean(t))
        .map((t) => t.slice(0, 80).toLowerCase()),
    );
    sourcePanels.push({
      id: d.id,
      title: d.filename,
      kind: "document",
      parseStatus: d.parseStatus,
      excerpts:
        chunks.length > 0
          ? chunks.map((c) => ({
              id: c.id,
              text: c.text.slice(0, 1200),
              highlight: [...citeSet].some((cite) =>
                c.text.toLowerCase().includes(cite.slice(0, 40)),
              ),
            }))
          : [
              {
                id: `${d.id}-empty`,
                text:
                  d.parseStatus === "ready"
                    ? "Document parsed but no chunks stored."
                    : `Parse status: ${d.parseStatus}. Upload processing may still be queued.`,
              },
            ],
    });
  }

  const apps = listApplications(orgId).filter(
    (a) => a.opportunityId === opportunityId,
  );
  const applicationId = apps[0]?.id ?? null;

  const nextActions: IntelligenceSnapshot["nextActions"] = [];
  if (docs.length === 0) {
    nextActions.push({
      label: "Upload solicitation",
      href: `/opportunities/${opportunityId}?tab=documents`,
    });
  }
  if (requirements.length === 0) {
    nextActions.push({
      label: "Open Requirements",
      href: `/opportunities/${opportunityId}?tab=requirements`,
    });
  }
  const sf330Applicable = isSf330Applicable(opp);
  if (sf330Applicable) {
    nextActions.push({
      label: "Prepare SF 330",
      href: applicationId
        ? `/packages/${applicationId}`
        : `/opportunities/${opportunityId}?tab=overview`,
      primary: true,
    });
  } else {
    nextActions.push({
      label: "SF 330 not applicable",
      href: `/opportunities/${opportunityId}?tab=overview`,
    });
  }
  if (applicationId) {
    nextActions.push({
      label: "Compliance review",
      href: `/packages/${applicationId}?tab=compliance`,
    });
    nextActions.push({
      label: "Export package",
      href: `/packages/${applicationId}?tab=export`,
    });
  }
  nextActions.push({
    label: "Open Go/No-Go",
    href: `/opportunities/${opportunityId}?tab=eligibility`,
  });
  nextActions.push({
    label: "Ask Bidora Intelligence chat",
    href: `/assistant?opportunityId=${opportunityId}&view=chat`,
  });
  if (opp.stage === "new" || !opp.savedAt) {
    nextActions.push({
      label: "Open Pipeline",
      href: `/opportunities`,
    });
  }

  const labels = [
    opp.noticeType,
    opp.setAside,
    opp.isSynthetic ? "Synthetic" : "Live",
    opp.sourceId,
  ].filter(Boolean) as string[];

  const hasAiReqs = requirements.some(
    (r) => r.source === "ai" || r.source === "openai",
  );
  const libraryFit = match?.projectMatches[0]?.score ?? null;
  // Never surface thin provisional fit scores — prefer library match or insufficient evidence.
  const fit =
    libraryFit != null
      ? libraryFit
      : hasAiReqs && opp.fitScore != null && Number(opp.fitScore) > 55
        ? Number(opp.fitScore)
        : null;

  const summaryParts: string[] = [];
  if (requirements.length > 0) {
    summaryParts.push(
      `${requirements.length} cited requirement(s) extracted (${requirements.filter((r) => r.source === "ai" || r.source === "openai").length} OpenAI / ${requirements.filter((r) => r.source === "heuristic").length} heuristic).`,
    );
  }
  if (scorecard?.summary) summaryParts.push(scorecard.summary);
  if (match?.projectMatches[0]) {
    summaryParts.push(
      `Top library reference: ${match.projectMatches[0].projectName} (${Math.round(match.projectMatches[0].score)}% match).`,
    );
  } else if (requirements.length > 0) {
    summaryParts.push(
      "No library project match yet — add verified past-performance projects or refresh matching. Qualification fit is withheld until evidence exists.",
    );
  }
  if (opp.summary && requirements.length === 0) {
    summaryParts.push(opp.summary.slice(0, 280));
  }
  if (summaryParts.length === 0) {
    summaryParts.push(
      "Analysis summary will fill in after notice analysis and library matching complete. No unverified claims are shown.",
    );
  }

  return {
    opportunity: {
      id: opp.id,
      title: opp.title,
      agency: opp.agency,
      location: opp.location,
      dueAt: opp.dueAt,
      stage: opp.stage,
      noticeType: opp.noticeType,
      solicitationNumber: opp.solicitationNumber,
      setAside: opp.setAside,
      naics: opp.naics,
      summary: opp.summary,
      sourceUrl: opp.sourceUrl,
      fitScore: opp.fitScore,
      sourceId: opp.sourceId,
      externalId: opp.externalId,
    },
    classification: {
      noticeType: opp.noticeType,
      setAside: opp.setAside,
      naics: opp.naics,
      stage: opp.stage,
      labels,
    },
    aiKeyPresent: openaiConfigured(),
    analysisStatus: {
      label:
        requirements.some((r) => r.source === "ai")
          ? "OpenAI extraction present"
          : requirements.length > 0
            ? openaiConfigured()
              ? "Heuristic / stored extraction (OpenAI key present — refresh to retry)"
              : "Heuristic / stored extraction"
            : openaiConfigured()
              ? "OpenAI analyze pending"
              : "Heuristic-only (no OPENAI_API_KEY)",
      requirementsCount: requirements.length,
      aiExtractCount: requirements.filter(
        (r) => r.source === "ai" || r.source === "openai",
      ).length,
      heuristicCount: requirements.filter((r) => r.source === "heuristic")
        .length,
      analyzeJobsQueued: analyzeJobs.filter((j) => j.status === "queued")
        .length,
      analyzeJobsSucceeded: analyzeJobs.filter((j) => j.status === "succeeded")
        .length,
      hasMatchRun: Boolean(match),
      hasGoNoGo: Boolean(goNoGo),
      documentCount: docs.length,
      parsedDocumentCount: docs.filter((d) => d.parseStatus === "ready").length,
    },
    scorecards: {
      qualificationFit: fit,
      qualificationFitSource: match?.projectMatches[0]
        ? "Library project match (stored)"
        : fit == null
          ? "Insufficient evidence — no verified qualification score"
          : "Stored fit score on opportunity",
      mandatoryMet,
      mandatoryTotal,
      matchingProjects: match?.projectMatches.length ?? 0,
      qualifiedPeople: match?.employeeMatches.length ?? 0,
    },
    summary: summaryParts.join(" "),
    requirements: reqRows,
    projects: dedupeByKey(
      (match?.projectMatches || []).map((p) => {
        const hits = parseHitDetails(p.criteriaHits);
        return {
          id: p.projectId,
          name: p.projectName,
          score: p.score,
          explanation: p.explanation || "",
          typology: p.typology,
          disciplines: parseJsonStringList(p.disciplines),
          scopeSummary: p.scopeSummary ?? null,
          firmRole: p.firmRole ?? null,
          squareFootage: p.squareFootage ?? null,
          locationLabel:
            [p.locationCity, p.locationState].filter(Boolean).join(", ") ||
            null,
          coverImageUrl: resolveDemoProjectCoverUrl(
            p.projectName,
            p.coverImageUrl ?? null,
          ),
          constructionCost: p.constructionCost ?? null,
          completionYear: p.completionYear ?? null,
          ownerClient: p.ownerClient ?? null,
          isSynthetic: Boolean(p.isSynthetic),
          hitDetails: hits,
        };
      }),
      (p) => p.name.toLowerCase(),
    ).slice(0, 8),
    people: dedupeByKey(
      (match?.employeeMatches || []).map((e) => {
        const hits = parseHitDetails(e.criteriaHits);
        return {
          id: e.employeeId,
          fullName: e.fullName,
          title: e.title,
          score: e.score,
          explanation: e.explanation || "",
          photoUrl: e.photoUrl ?? null,
          yearsExperience: e.yearsExperience ?? null,
          disciplines: parseJsonStringList(e.disciplines),
          licenses: parseLicenseLabels(e.licenses),
          resumeSummary: e.resumeSummary ?? null,
          isSynthetic: Boolean(e.isSynthetic),
          hitDetails: hits,
        };
      }),
      (p) => p.fullName.toLowerCase(),
    ).slice(0, 8),
    eligibilityCriteria: (scorecard?.criteria || [])
      .filter((c) => c.label)
      .slice(0, 12)
      .map((c) => ({
        label: c.label || "",
        status: c.status || "needs_review",
        lane: c.lane || "solicitation_specific",
        detail: c.detail || "",
        evidence: (c as { evidence?: string }).evidence || "",
      })),
    missingEvidence,
    hardBlockers,
    sourcePanels,
    nextActions,
    applicationId,
    goNoGoDecision: goNoGo?.decision ?? null,
    goNoGoSummary: scorecard?.summary ?? null,
  };
}
