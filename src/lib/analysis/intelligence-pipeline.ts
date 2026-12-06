/**
 * Session-free Assistant automation pipeline.
 * Used by ensureOpportunityIntelligence and offline verification scripts.
 */
import { and, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { aiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  employeeMatches,
  employees,
  goNoGoDecisions,
  jobs,
  matchRuns,
  opportunities,
  opportunityRequirements,
  orgs,
  projectMatches,
  projects,
} from "@/lib/db/schema";
import {
  ensureNoticeTextDocument,
  fetchPublicSolicitationAttachments,
} from "@/lib/documents/attachment-fetch";
import { processIngestJob } from "@/lib/documents/ingest";
import { evaluateEligibility } from "@/lib/library/eligibility";
import {
  matchEmployeesToSolicitation,
  matchProjectsToSolicitation,
} from "@/lib/library/matching";
import { latestGoNoGo, latestMatchRun } from "@/lib/queries/library";
import {
  drainOpportunityAnalyzeQueue,
  processOpportunityAnalyzeJob,
  queueOpportunityAnalyses,
} from "@/lib/opportunities/opportunity-analyze";

export type IntelligencePipelineResult = {
  ok: boolean;
  message: string;
  queuedAnalyze: number;
  drained: number;
  ranMatch: boolean;
  ranGoNoGo: boolean;
  attachmentsDownloaded: number;
  attachmentNote: string;
  requirementsCount: number;
  projectMatchCount: number;
  employeeMatchCount: number;
};

function executeMatching(orgId: string, opportunityId: string): {
  ok: boolean;
  projectCount: number;
  employeeCount: number;
} {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (!opp) return { ok: false, projectCount: 0, employeeCount: 0 };

  const reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  let naics: string[] = [];
  try {
    naics = opp.naics ? JSON.parse(opp.naics) : [];
  } catch {
    naics = [];
  }

  const ctx = {
    title: opp.title,
    agency: opp.agency,
    location: opp.location,
    summary: opp.summary,
    naics,
    setAside: opp.setAside,
    requirements: reqs.map((r) => ({
      label: r.label,
      detail: r.detail,
      category: r.category,
    })),
  };

  const projectRows = db
    .select()
    .from(projects)
    .where(and(eq(projects.orgId, orgId), isNull(projects.archivedAt)))
    .all();
  const employeeRows = db
    .select()
    .from(employees)
    .where(and(eq(employees.orgId, orgId), isNull(employees.archivedAt)))
    .all();

  const projectResults = matchProjectsToSolicitation(projectRows, ctx);
  const employeeResults = matchEmployeesToSolicitation(
    employeeRows.map((e) => ({
      ...e,
      isActive: Boolean(e.isActive),
    })),
    ctx,
  );

  const runId = nanoid();
  db.insert(matchRuns)
    .values({
      id: runId,
      orgId,
      opportunityId,
      status: "succeeded",
      modelInfo: JSON.stringify({
        mode: "structured_keyword",
        semantic: false,
        aiConfigured: aiConfigured(),
        note: "Scores from weighted criterion hits × completeness factor",
      }),
    })
    .run();

  for (const r of projectResults.slice(0, 20)) {
    db.insert(projectMatches)
      .values({
        id: nanoid(),
        matchRunId: runId,
        projectId: r.projectId,
        score: r.score,
        explanation: r.explanation,
        criteriaHits: JSON.stringify(r.hits),
      })
      .run();
  }
  for (const r of employeeResults.slice(0, 20)) {
    db.insert(employeeMatches)
      .values({
        id: nanoid(),
        matchRunId: runId,
        employeeId: r.employeeId,
        score: r.score,
        explanation: r.explanation,
        criteriaHits: JSON.stringify(r.hits),
      })
      .run();
  }

  const top = projectResults[0]?.score ?? null;
  if (top != null) {
    db.update(opportunities)
      .set({ fitScore: top, updatedAt: new Date().toISOString() })
      .where(eq(opportunities.id, opportunityId))
      .run();
  }

  return {
    ok: true,
    projectCount: projectResults.length,
    employeeCount: employeeResults.length,
  };
}

function executeGoNoGoDraft(
  orgId: string,
  opportunityId: string,
  decidedBy: string,
): boolean {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (!opp) return false;
  const org = db.select().from(orgs).where(eq(orgs.id, orgId)).get();
  if (!org) return false;

  const reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  const result = evaluateEligibility(
    {
      name: org.name,
      uei: org.uei,
      cageCode: org.cageCode,
      samRegistrationStatus: org.samRegistrationStatus,
      samExpiration: org.samExpiration,
      certifications: org.certifications,
      insurance: org.insurance,
      authorizedReps: org.authorizedReps,
      disciplines: org.disciplines,
      primaryNaics: org.primaryNaics,
    },
    {
      title: opp.title,
      setAside: opp.setAside,
      naics: opp.naics,
      summary: opp.summary,
      requirements: reqs.map((r) => ({
        category: r.category,
        label: r.label,
        detail: r.detail,
        isKnockout: Boolean(r.isKnockout),
      })),
    },
  );

  const decision = result.canRecommendGo ? "defer" : "draft";
  db.insert(goNoGoDecisions)
    .values({
      id: nanoid(),
      orgId,
      opportunityId,
      decision,
      scorecard: JSON.stringify(result),
      rationale: result.summary,
      decidedBy,
      decidedAt: new Date().toISOString(),
    })
    .run();
  return true;
}

/** Full automation path — no session / Next cache dependency. */
export async function runOpportunityIntelligencePipeline(opts: {
  orgId: string;
  opportunityId: string;
  userId: string;
  /** Clear cached heuristic requirements and re-queue analyze (OpenAI when available). */
  forceRefresh?: boolean;
}): Promise<IntelligencePipelineResult> {
  const { orgId, opportunityId, userId, forceRefresh = false } = opts;

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (!opp) {
    return {
      ok: false,
      message: "Opportunity not found.",
      queuedAnalyze: 0,
      drained: 0,
      ranMatch: false,
      ranGoNoGo: false,
      attachmentsDownloaded: 0,
      attachmentNote: "",
      requirementsCount: 0,
      projectMatchCount: 0,
      employeeMatchCount: 0,
    };
  }

  let attachmentsDownloaded = 0;
  let attachmentNote = "";
  try {
    const fetchResult = await fetchPublicSolicitationAttachments({
      orgId,
      opportunityId,
      createdBy: userId,
    });
    attachmentsDownloaded = fetchResult.downloaded;
    attachmentNote = fetchResult.note;
  } catch (err) {
    attachmentNote = `Attachment fetch skipped: ${
      err instanceof Error ? err.message.slice(0, 120) : "error"
    }`;
  }

  await ensureNoticeTextDocument({
    orgId,
    opportunityId,
    createdBy: userId,
  }).catch(() => null);

  const ingestQueued = db
    .select()
    .from(jobs)
    .where(
      and(
        eq(jobs.orgId, orgId),
        eq(jobs.kind, "ingest_parse"),
        eq(jobs.status, "queued"),
      ),
    )
    .all()
    .slice(0, 4);
  for (const j of ingestQueued) {
    await processIngestJob(j.id).catch(() => undefined);
  }

  let reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  const onlyHeuristic =
    reqs.length > 0 &&
    reqs.every((r) => r.source === "heuristic" || r.source === "seed");
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const today = new Date().toISOString().slice(0, 10);
  const triedOpenAIToday = db
    .select()
    .from(jobs)
    .where(and(eq(jobs.orgId, orgId), eq(jobs.kind, "opportunity_analyze")))
    .all()
    .some(
      (j) =>
        j.inputRef === opportunityId &&
        j.outputRef?.includes(`day:${today}`) &&
        /openai:[01]/.test(j.outputRef),
    );
  // Re-run when empty, forced, or heuristic-only with OpenAI available and not yet tried today.
  const shouldReanalyze =
    forceRefresh ||
    reqs.length === 0 ||
    (onlyHeuristic && hasOpenAI && !triedOpenAIToday);

  if (shouldReanalyze && reqs.length > 0) {
    for (const r of reqs.filter((p) => p.source !== "user")) {
      db.delete(opportunityRequirements)
        .where(eq(opportunityRequirements.id, r.id))
        .run();
    }
    // Bust content-hash short-circuit on prior analyze jobs for this opp.
    const priorJobs = db
      .select()
      .from(jobs)
      .where(
        and(eq(jobs.orgId, orgId), eq(jobs.kind, "opportunity_analyze")),
      )
      .all()
      .filter((j) => j.inputRef === opportunityId);
    for (const j of priorJobs) {
      if (j.status === "succeeded" && j.outputRef?.includes("hash:")) {
        db.update(jobs)
          .set({
            outputRef: `${j.outputRef};stale:1`,
          })
          .where(eq(jobs.id, j.id))
          .run();
      }
    }
    reqs = [];
  }

  let queuedAnalyze = 0;
  if (reqs.length === 0) {
    queuedAnalyze = await queueOpportunityAnalyses(orgId, [opportunityId]);
  }

  const mine = db
    .select()
    .from(jobs)
    .where(
      and(
        eq(jobs.orgId, orgId),
        eq(jobs.kind, "opportunity_analyze"),
        eq(jobs.status, "queued"),
      ),
    )
    .all()
    .filter((j) => j.inputRef === opportunityId);

  for (const j of mine.slice(0, 2)) {
    await processOpportunityAnalyzeJob(j.id);
  }

  const drain = await drainOpportunityAnalyzeQueue(6);
  const drained = drain.processed + mine.length;

  reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  let ranMatch = false;
  let projectMatchCount = 0;
  let employeeMatchCount = 0;
  const existingMatch = latestMatchRun(orgId, opportunityId);
  const shouldMatch =
    forceRefresh ||
    drained > 0 ||
    !existingMatch ||
    ((existingMatch.projectMatches?.length ?? 0) === 0 &&
      (existingMatch.employeeMatches?.length ?? 0) === 0);
  if (shouldMatch) {
    const matchResult = executeMatching(orgId, opportunityId);
    ranMatch = matchResult.ok;
    projectMatchCount = matchResult.projectCount;
    employeeMatchCount = matchResult.employeeCount;
  } else if (existingMatch) {
    projectMatchCount = existingMatch.projectMatches.length;
    employeeMatchCount = existingMatch.employeeMatches.length;
  }

  let ranGoNoGo = false;
  const shouldGoNoGo =
    forceRefresh || !latestGoNoGo(orgId, opportunityId) || drained > 0;
  if (shouldGoNoGo) {
    ranGoNoGo = executeGoNoGoDraft(orgId, opportunityId, userId);
  }

  const aiCount = reqs.filter((r) => r.source === "ai").length;
  const modeNote =
    aiCount > 0
      ? `OpenAI extraction (${aiCount} cited).`
      : hasOpenAI
        ? "Heuristic extraction (OpenAI key present but no cited AI rows this run)."
        : "Heuristic extraction (OPENAI_API_KEY not configured).";

  return {
    ok: true,
    message: `Bidora Intelligence refreshed. ${modeNote}`,
    queuedAnalyze,
    drained,
    ranMatch,
    ranGoNoGo,
    attachmentsDownloaded,
    attachmentNote,
    requirementsCount: reqs.length,
    projectMatchCount,
    employeeMatchCount,
  };
}
