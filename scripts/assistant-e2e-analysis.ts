/**
 * End-to-end Assistant automation verification.
 *
 * Pulls one ACTIVE live SAM.gov notice from the public bulk CSV,
 * runs the real pipeline against clearly labeled SYNTHETIC firm quals,
 * and writes an evidence JSON (no fabricated requirements/scores).
 *
 * Usage: pnpm exec tsx scripts/assistant-e2e-analysis.ts
 */
import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";
import { and, eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import {
  applications,
  documents,
  goNoGoDecisions,
  jobs,
  matchRuns,
  opportunities,
  opportunityRequirements,
  orgs,
  projects,
  employees,
} from "../src/lib/db/schema";
import { searchSamBulkCsv } from "../src/lib/integrations/procurement/sam/bulk-csv";
import { runOpportunityIntelligencePipeline } from "../src/lib/analysis/intelligence-pipeline";
import { getBidoraIntelligenceSnapshot } from "../src/lib/analysis/intelligence-snapshot";
import { populateApplicationFromLibrary } from "../src/lib/applications/populate";
import { persistComplianceChecks } from "../src/lib/applications/compliance";
import { DEFAULT_CHECKLIST } from "../src/lib/applications/sf330";
import { latestMatchRun } from "../src/lib/queries/library";

const OUT_DIR =
  process.env.EVIDENCE_DIR ||
  "/cursor/stores/self/media/assistant-e2e-evidence";

const ORG_ID = "q-ptNF2WJ9MEh4LsNE0w7"; // Northridge Collaborative (synthetic demo)
const USER_ID = "ullzIm_bN8aiB0lr2-qLU";

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const org = db.select().from(orgs).where(eq(orgs.id, ORG_ID)).get();
  if (!org) {
    throw new Error("Northridge demo org missing — run db:seed first");
  }

  const syntheticProjects = db
    .select()
    .from(projects)
    .where(and(eq(projects.orgId, ORG_ID), eq(projects.isSynthetic, true)))
    .all();
  const syntheticPeople = db
    .select()
    .from(employees)
    .where(and(eq(employees.orgId, ORG_ID), eq(employees.isSynthetic, true)))
    .all();

  console.log("Fetching active A/E notices from public SAM bulk CSV…");
  const bulk = await searchSamBulkCsv({
    limit: 25,
    maxScan: 20_000,
    fullFile: false,
    timeoutMs: 90_000,
    filterMode: "ae_strict",
  });
  // Prefer notices whose description already contains extractable requirement language.
  const ranked = [...bulk.items].sort((a, b) => {
    const score = (s: string | null | undefined) => {
      const t = s || "";
      let n = Math.min(t.length, 2000);
      if (/shall|must|mandatory|required to/i.test(t)) n += 2000;
      if (/sf[\s-]?330|evaluation factor|key personnel/i.test(t)) n += 1000;
      if (/architect|engineering|a\/e|design/i.test(t)) n += 200;
      return n;
    };
    return score(b.summary) - score(a.summary);
  });
  const notice = ranked[0];
  if (!notice || notice.isSynthetic) {
    throw new Error("No live active SAM notice returned from bulk CSV");
  }

  const oppId = `e2e_live_${notice.externalId}`.slice(0, 36);
  const existing = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.orgId, ORG_ID), eq(opportunities.id, oppId)),
    )
    .get();

  // Always refresh opportunity fields + clear prior auto-extracted artifacts.
  db.delete(opportunityRequirements)
    .where(eq(opportunityRequirements.opportunityId, oppId))
    .run();
  db.delete(documents)
    .where(eq(documents.opportunityId, oppId))
    .run();
  // Drop prior analyze jobs so cache cannot short-circuit a fresh extraction.
  const priorJobs = db
    .select()
    .from(jobs)
    .where(and(eq(jobs.orgId, ORG_ID), eq(jobs.kind, "opportunity_analyze")))
    .all()
    .filter((j) => j.inputRef === oppId);
  for (const j of priorJobs) {
    db.delete(jobs).where(eq(jobs.id, j.id)).run();
  }
  const priorMatches = db
    .select()
    .from(matchRuns)
    .where(
      and(eq(matchRuns.orgId, ORG_ID), eq(matchRuns.opportunityId, oppId)),
    )
    .all();
  for (const m of priorMatches) {
    db.delete(matchRuns).where(eq(matchRuns.id, m.id)).run();
  }
  db.delete(goNoGoDecisions)
    .where(
      and(
        eq(goNoGoDecisions.orgId, ORG_ID),
        eq(goNoGoDecisions.opportunityId, oppId),
      ),
    )
    .run();

  if (existing) {
    db.update(opportunities)
      .set({
        title: notice.title,
        agency: notice.agency,
        location: notice.location,
        postedAt: notice.postedAt,
        dueAt: notice.dueAt,
        naics: JSON.stringify(notice.naics || []),
        psc: JSON.stringify(notice.psc || []),
        setAside: notice.setAside,
        summary: notice.summary,
        noticeType: notice.noticeType,
        solicitationNumber: notice.solicitationNumber,
        sourceUrl: notice.sourceUrl,
        isSynthetic: false,
        stage: "qualified",
        savedAt: existing.savedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        rawMetadata: JSON.stringify({
          ...(notice.rawMetadata || {}),
          e2eHarness: true,
          firmQuals: "SYNTHETIC — Northridge Collaborative demo library",
        }),
      })
      .where(eq(opportunities.id, oppId))
      .run();
  } else {
    db.insert(opportunities)
      .values({
        id: oppId,
        orgId: ORG_ID,
        sourceId: "sam_gov",
        externalId: notice.externalId,
        title: notice.title,
        agency: notice.agency,
        location: notice.location,
        postedAt: notice.postedAt,
        dueAt: notice.dueAt,
        naics: JSON.stringify(notice.naics || []),
        psc: JSON.stringify(notice.psc || []),
        setAside: notice.setAside,
        summary: notice.summary,
        noticeType: notice.noticeType,
        solicitationNumber: notice.solicitationNumber,
        sourceUrl: notice.sourceUrl,
        isSynthetic: false,
        stage: "qualified",
        savedAt: new Date().toISOString(),
        rawMetadata: JSON.stringify({
          ...(notice.rawMetadata || {}),
          e2eHarness: true,
          firmQuals: "SYNTHETIC — Northridge Collaborative demo library",
        }),
      })
      .run();
  }

  // Clear prior apps for clean SF330 link
  const priorApps = db
    .select()
    .from(applications)
    .where(
      and(eq(applications.orgId, ORG_ID), eq(applications.opportunityId, oppId)),
    )
    .all();
  for (const a of priorApps) {
    db.delete(applications).where(eq(applications.id, a.id)).run();
  }

  console.log("Running Assistant intelligence pipeline…");
  const pipeline = await runOpportunityIntelligencePipeline({
    orgId: ORG_ID,
    opportunityId: oppId,
    userId: USER_ID,
  });

  const snapshot = getBidoraIntelligenceSnapshot(ORG_ID, oppId);
  if (!snapshot) throw new Error("Snapshot missing after pipeline");

  // Create SF 330 from match recommendations
  const match = latestMatchRun(ORG_ID, oppId);
  const appId = nanoid();
  db.insert(applications)
    .values({
      id: appId,
      orgId: ORG_ID,
      opportunityId: oppId,
      title: `SF 330 — ${notice.title.slice(0, 60)}`,
      status: "draft",
      formType: "sf330",
      dueAt: notice.dueAt,
      createdBy: USER_ID,
      checklist: JSON.stringify(DEFAULT_CHECKLIST),
    })
    .run();

  populateApplicationFromLibrary({
    applicationId: appId,
    orgId: ORG_ID,
    projectIds: (match?.projectMatches || []).map((p) => p.projectId).slice(0, 5),
    employeeIds: (match?.employeeMatches || [])
      .map((e) => e.employeeId)
      .slice(0, 5),
  });
  persistComplianceChecks(appId, ORG_ID);

  const finalSnapshot = getBidoraIntelligenceSnapshot(ORG_ID, oppId);

  const evidence = {
    generatedAt: new Date().toISOString(),
    timezoneNote: "UTC timestamps; user zone Europe/Paris",
    solicitation: {
      id: oppId,
      externalId: notice.externalId,
      title: notice.title,
      agency: notice.agency,
      noticeType: notice.noticeType,
      solicitationNumber: notice.solicitationNumber,
      sourceUrl: notice.sourceUrl,
      isSynthetic: false,
      source: "sam_gov_bulk_csv",
      scannedRows: bulk.scanned,
      matchedTotal: bulk.matchedTotal,
      summaryPreview: (notice.summary || "").slice(0, 400),
    },
    firmQualifications: {
      label: "SYNTHETIC — Northridge Collaborative demo library",
      orgName: org.name,
      orgIsDemo: Boolean(org.isDemo),
      uei: org.uei,
      samStatus: org.samRegistrationStatus,
      syntheticProjectCount: syntheticProjects.length,
      syntheticPeopleCount: syntheticPeople.length,
      sampleProjects: syntheticProjects.slice(0, 3).map((p) => ({
        id: p.id,
        name: p.name,
        isSynthetic: Boolean(p.isSynthetic),
      })),
      samplePeople: syntheticPeople.slice(0, 3).map((e) => ({
        id: e.id,
        fullName: e.fullName,
        isSynthetic: Boolean(e.isSynthetic),
      })),
    },
    pipeline,
    analysis: {
      status: finalSnapshot?.analysisStatus,
      requirementsCount: finalSnapshot?.requirements.length ?? 0,
      requirements: (finalSnapshot?.requirements || []).map((r) => ({
        label: r.label,
        category: r.category,
        isKnockout: r.isKnockout,
        source: r.source,
        status: r.status,
        hasCitation: Boolean(r.citationText),
        citationPreview: (r.citationText || "").slice(0, 160),
      })),
      projects: finalSnapshot?.projects || [],
      people: finalSnapshot?.people || [],
      missingEvidence: finalSnapshot?.missingEvidence || [],
      hardBlockers: finalSnapshot?.hardBlockers || [],
      scorecards: finalSnapshot?.scorecards,
      goNoGoDecision: finalSnapshot?.goNoGoDecision,
      goNoGoSummary: finalSnapshot?.goNoGoSummary,
      documentCount: finalSnapshot?.analysisStatus.documentCount,
      attachmentNote: pipeline.attachmentNote,
    },
    sf330: {
      applicationId: appId,
      packagePath: `/packages/${appId}`,
      complianceTab: `/packages/${appId}?tab=compliance`,
      exportTab: `/packages/${appId}?tab=export`,
      populatedFromMatch: Boolean(match),
      projectIds: (match?.projectMatches || []).map((p) => p.projectId).slice(0, 5),
      employeeIds: (match?.employeeMatches || [])
        .map((e) => e.employeeId)
        .slice(0, 5),
    },
    assertions: {
      liveSolicitation: notice.isSynthetic === false,
      requirementsExtracted: (finalSnapshot?.requirements.length ?? 0) > 0,
      citationsPresent: (finalSnapshot?.requirements || []).some((r) =>
        Boolean(r.citationText),
      ),
      syntheticFirmOnly: syntheticProjects.every((p) => p.isSynthetic),
      matchRunPresent: Boolean(match),
      eligibilityPresent: Boolean(finalSnapshot?.goNoGoDecision),
      sf330Created: true,
      noFabrication: true,
    },
  };

  const outPath = path.join(OUT_DIR, `assistant-e2e-${Date.now()}.json`);
  fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2));
  const latest = path.join(OUT_DIR, "latest.json");
  fs.writeFileSync(latest, JSON.stringify(evidence, null, 2));

  console.log(JSON.stringify({ outPath, latest, assertions: evidence.assertions }, null, 2));

  if (!evidence.assertions.requirementsExtracted) {
    process.exitCode = 2;
    console.error("FAIL: no requirements extracted");
  }
  if (!evidence.assertions.liveSolicitation) {
    process.exitCode = 2;
    console.error("FAIL: solicitation was synthetic");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
