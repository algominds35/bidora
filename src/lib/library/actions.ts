"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { authorize, can } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { aiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  auditLogs,
  employeeMatches,
  employees,
  goNoGoDecisions,
  importReviewItems,
  matchRuns,
  opportunities,
  opportunityRequirements,
  orgOffices,
  orgs,
  projectEmployees,
  projectMatches,
  projects,
} from "@/lib/db/schema";
import { scoreProjectCompleteness } from "@/lib/library/completeness";
import { evaluateEligibility } from "@/lib/library/eligibility";
import {
  matchEmployeesToSolicitation,
  matchProjectsToSolicitation,
} from "@/lib/library/matching";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

function jsonList(raw: string): string {
  return JSON.stringify(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export async function saveProject(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");

  const id = String(formData.get("id") || "") || nanoid();
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Project name is required." };

  const payload = {
    name,
    ownerClient: String(formData.get("ownerClient") || "").trim() || null,
    clientContact: String(formData.get("clientContact") || "").trim() || null,
    locationCity: String(formData.get("locationCity") || "").trim() || null,
    locationState:
      String(formData.get("locationState") || "").trim().toUpperCase() || null,
    completionYear: Number(formData.get("completionYear") || "") || null,
    constructionCost: Number(formData.get("constructionCost") || "") || null,
    firmFee: Number(formData.get("firmFee") || "") || null,
    firmRole: String(formData.get("firmRole") || "").trim() || null,
    typology: String(formData.get("typology") || "").trim() || null,
    ownerType: String(formData.get("ownerType") || "").trim() || null,
    squareFootage: Number(formData.get("squareFootage") || "") || null,
    disciplines: jsonList(String(formData.get("disciplines") || "")),
    scopeSummary: String(formData.get("scopeSummary") || "").trim() || null,
    relevanceTags: jsonList(String(formData.get("relevanceTags") || "")),
    sf330ProfileCode:
      String(formData.get("sf330ProfileCode") || "").trim() || null,
    reviewStatus: String(formData.get("reviewStatus") || "verified"),
    importSource: String(formData.get("importSource") || "manual"),
    isSynthetic: false,
    updatedAt: new Date().toISOString(),
  };

  const completeness = scoreProjectCompleteness(payload);

  const existing = db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.orgId, session.orgId)))
    .get();

  if (existing) {
    db.update(projects)
      .set({ ...payload, completenessScore: completeness.score })
      .where(eq(projects.id, id))
      .run();
  } else {
    db.insert(projects)
      .values({
        id,
        orgId: session.orgId,
        completenessScore: completeness.score,
        ...payload,
      })
      .run();
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  redirect(`/projects/${id}`);
}

export async function archiveProject(formData: FormData): Promise<void> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const id = String(formData.get("id") || "");
  db.update(projects)
    .set({ archivedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(and(eq(projects.id, id), eq(projects.orgId, session.orgId)))
    .run();
  revalidatePath("/projects");
}

export async function duplicateProject(formData: FormData): Promise<void> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const id = String(formData.get("id") || "");
  const src = db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.orgId, session.orgId)))
    .get();
  if (!src) return;
  const newId = nanoid();
  db.insert(projects)
    .values({
      id: newId,
      orgId: src.orgId,
      name: `${src.name} (copy)`,
      ownerClient: src.ownerClient,
      clientContact: src.clientContact,
      locationCity: src.locationCity,
      locationState: src.locationState,
      completionYear: src.completionYear,
      constructionCost: src.constructionCost,
      firmFee: src.firmFee,
      firmRole: src.firmRole,
      typology: src.typology,
      ownerType: src.ownerType,
      squareFootage: src.squareFootage,
      disciplines: src.disciplines,
      scopeSummary: src.scopeSummary,
      relevanceTags: src.relevanceTags,
      sf330ProfileCode: src.sf330ProfileCode,
      completenessScore: src.completenessScore,
      reviewStatus: src.reviewStatus,
      importSource: src.importSource,
      isSynthetic: src.isSynthetic,
      duplicatedFromId: src.id,
      archivedAt: null,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    })
    .run();
  revalidatePath("/projects");
  redirect(`/projects/${newId}`);
}

export async function importProjectsCsv(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file with a header row." };
  }
  const text = await file.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { error: "CSV needs a header and at least one row." };

  const headers = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
  const nameIdx = headers.findIndex((h) => h === "name" || h === "project");
  if (nameIdx < 0) return { error: "CSV must include a name/project column." };

  let created = 0;
  for (const line of lines.slice(1)) {
    const cols = line.split(",").map((c) => c.trim());
    const name = cols[nameIdx];
    if (!name) continue;
    const id = nanoid();
    const ownerClient = cols[headers.indexOf("owner_client")] || cols[headers.indexOf("client")] || null;
    const locationState = cols[headers.indexOf("state")] || null;
    const typology = cols[headers.indexOf("typology")] || null;
    const payload = {
      name,
      ownerClient,
      locationState,
      typology,
      scopeSummary: cols[headers.indexOf("scope")] || null,
      disciplines: "[]",
      relevanceTags: "[]",
      reviewStatus: "needs_review" as const,
      importSource: "csv",
      isSynthetic: false,
    };
    const completeness = scoreProjectCompleteness(payload);
    db.insert(projects)
      .values({
        id,
        orgId: session.orgId,
        completenessScore: completeness.score,
        updatedAt: new Date().toISOString(),
        ...payload,
      })
      .run();
    db.insert(importReviewItems)
      .values({
        id: nanoid(),
        orgId: session.orgId,
        entityType: "project",
        entityId: id,
        source: "csv",
        status: "needs_review",
        payload: JSON.stringify(payload),
        notes: aiConfigured()
          ? "CSV imported — AI enrichment available but not auto-applied"
          : "CSV imported — labeled needs_review; no AI key to enrich",
      })
      .run();
    created += 1;
  }

  revalidatePath("/projects");
  revalidatePath("/settings/review-queue");
  return { ok: true, message: `Imported ${created} project(s) into review.` };
}

export async function exportProjectsCsv(): Promise<string> {
  const session = await requireSession();
  authorize(session, "content.view");
  const rows = db
    .select()
    .from(projects)
    .where(and(eq(projects.orgId, session.orgId), isNull(projects.archivedAt)))
    .all();
  const header =
    "name,owner_client,city,state,completion_year,typology,firm_role,completeness_score,review_status";
  const lines = rows.map((r) =>
    [
      r.name,
      r.ownerClient,
      r.locationCity,
      r.locationState,
      r.completionYear,
      r.typology,
      r.firmRole,
      r.completenessScore,
      r.reviewStatus,
    ]
      .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header, ...lines].join("\n");
}

export async function saveEmployee(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");

  const id = String(formData.get("id") || "") || nanoid();
  const fullName = String(formData.get("fullName") || "").trim();
  if (!fullName) return { error: "Full name is required." };

  const licensesRaw = String(formData.get("licenses") || "").trim();
  const certsRaw = String(formData.get("certifications") || "").trim();

  const payload = {
    fullName,
    title: String(formData.get("title") || "").trim() || null,
    yearsExperience: Number(formData.get("yearsExperience") || "") || null,
    yearsWithFirm: Number(formData.get("yearsWithFirm") || "") || null,
    licenses: licensesRaw
      ? JSON.stringify(
          licensesRaw.split(";").map((chunk) => {
            const [state, type, expiresAt] = chunk.split("|").map((s) => s.trim());
            return { state, type, expiresAt: expiresAt || null };
          }),
        )
      : null,
    certifications: certsRaw
      ? JSON.stringify(
          certsRaw.split(";").map((chunk) => {
            const [name, issuer, expiresAt] = chunk.split("|").map((s) => s.trim());
            return { name, issuer, expiresAt: expiresAt || null };
          }),
        )
      : null,
    disciplines: jsonList(String(formData.get("disciplines") || "")),
    resumeSummary: String(formData.get("resumeSummary") || "").trim() || null,
    education: String(formData.get("education") || "").trim() || null,
    availability: String(formData.get("availability") || "available"),
    reviewStatus: String(formData.get("reviewStatus") || "verified"),
    importSource: "manual",
    isSynthetic: false,
    isActive: true,
    updatedAt: new Date().toISOString(),
  };

  const existing = db
    .select()
    .from(employees)
    .where(and(eq(employees.id, id), eq(employees.orgId, session.orgId)))
    .get();

  if (existing) {
    db.update(employees).set(payload).where(eq(employees.id, id)).run();
  } else {
    db.insert(employees)
      .values({ id, orgId: session.orgId, ...payload })
      .run();
  }

  revalidatePath("/people");
  revalidatePath(`/people/${id}`);
  redirect(`/people/${id}`);
}

export async function queueResumeImport(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const employeeId = String(formData.get("employeeId") || "");
  const file = formData.get("file");
  if (!employeeId) return { error: "Missing employee." };
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Upload a resume PDF/DOCX/TXT." };
  }

  const emp = db
    .select()
    .from(employees)
    .where(and(eq(employees.id, employeeId), eq(employees.orgId, session.orgId)))
    .get();
  if (!emp) return { error: "Employee not found." };

  db.update(employees)
    .set({
      resumeImportStatus: "needs_review",
      reviewStatus: "needs_review",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(employees.id, employeeId))
    .run();

  db.insert(importReviewItems)
    .values({
      id: nanoid(),
      orgId: session.orgId,
      entityType: "employee",
      entityId: employeeId,
      source: aiConfigured() ? "ai" : "heuristic",
      status: "needs_review",
      payload: JSON.stringify({
        filename: file.name,
        bytes: file.size,
        note: aiConfigured()
          ? "Resume uploaded — AI extraction not auto-applied without human confirm"
          : "Resume uploaded — no AI key; queued for manual review (facts not invented)",
      }),
      notes: "Resume import scaffold — verify before treating as authoritative",
    })
    .run();

  revalidatePath(`/people/${employeeId}`);
  revalidatePath("/settings/review-queue");
  return { ok: true, message: "Resume queued for labeled review." };
}

export async function saveFirmProfile(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "org.manage");

  const sensitive = can(session.role, "firm.sensitive");
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Firm name is required." };

  const base = {
    name,
    brandDisplayName: String(formData.get("brandDisplayName") || name).trim(),
    disciplines: jsonList(String(formData.get("disciplines") || "")),
    primaryNaics: jsonList(String(formData.get("primaryNaics") || "")),
    legalEntityType: String(formData.get("legalEntityType") || "").trim() || null,
    yearEstablished: Number(formData.get("yearEstablished") || "") || null,
    employeeCountBand:
      String(formData.get("employeeCountBand") || "").trim() || null,
    updatedAt: new Date().toISOString(),
  };

  const sensitiveFields = sensitive
    ? {
        uei: String(formData.get("uei") || "").trim() || null,
        cageCode: String(formData.get("cageCode") || "").trim() || null,
        samRegistrationStatus:
          String(formData.get("samRegistrationStatus") || "").trim() || null,
        samExpiration: String(formData.get("samExpiration") || "").trim() || null,
        certifications: JSON.stringify({
          dbe: formData.get("cert_dbe") === "on",
          wbe: formData.get("cert_wbe") === "on",
          sdvosb: formData.get("cert_sdvosb") === "on",
          small_business: formData.get("cert_sb") === "on",
          hubzone: formData.get("cert_hubzone") === "on",
          eight_a: formData.get("cert_8a") === "on",
        }),
        insurance: JSON.stringify({
          general_liability: String(formData.get("ins_gl") || "").trim() || null,
          professional_liability:
            String(formData.get("ins_pl") || "").trim() || null,
          workers_comp: String(formData.get("ins_wc") || "").trim() || null,
        }),
        authorizedReps: JSON.stringify(
          String(formData.get("authorizedReps") || "")
            .split(";")
            .map((chunk) => chunk.trim())
            .filter(Boolean)
            .map((chunk) => {
              const [fullName, title, email] = chunk.split("|").map((s) => s.trim());
              return { fullName, title, email };
            }),
        ),
      }
    : {};

  db.update(orgs)
    .set({ ...base, ...sensitiveFields })
    .where(eq(orgs.id, session.orgId))
    .run();

  const hqName = String(formData.get("hqName") || "").trim();
  const hqCity = String(formData.get("hqCity") || "").trim() || null;
  const hqState = String(formData.get("hqState") || "").trim().toUpperCase() || null;
  if (hqName) {
    const hq = db
      .select()
      .from(orgOffices)
      .where(eq(orgOffices.orgId, session.orgId))
      .all()
      .find((o) => o.isHq);
    if (hq) {
      db.update(orgOffices)
        .set({ name: hqName, city: hqCity, state: hqState })
        .where(eq(orgOffices.id, hq.id))
        .run();
    } else {
      db.insert(orgOffices)
        .values({
          id: nanoid(),
          orgId: session.orgId,
          name: hqName,
          city: hqCity,
          state: hqState,
          isHq: true,
        })
        .run();
    }
  }

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId,
      actorUserId: session.userId,
      action: "firm.profile_updated",
      entityType: "org",
      entityId: session.orgId,
      meta: JSON.stringify({ sensitiveEdited: sensitive }),
    })
    .run();

  revalidatePath("/settings");
  revalidatePath("/settings/firm");
  return { ok: true, message: "Firm profile saved." };
}

export async function runOpportunityMatching(
  opportunityId: string,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  const reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, session.orgId),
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
    .where(and(eq(projects.orgId, session.orgId), isNull(projects.archivedAt)))
    .all();
  const employeeRows = db
    .select()
    .from(employees)
    .where(and(eq(employees.orgId, session.orgId), isNull(employees.archivedAt)))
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
      orgId: session.orgId,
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

  // Store fit score as top project match for pipeline display (real score)
  const top = projectResults[0]?.score ?? null;
  if (top != null) {
    db.update(opportunities)
      .set({ fitScore: top, updatedAt: new Date().toISOString() })
      .where(eq(opportunities.id, opportunityId))
      .run();
  }

  revalidatePath(`/opportunities/${opportunityId}`);
  return {
    ok: true,
    message: `Matched ${projectResults.length} projects and ${employeeResults.length} people.`,
  };
}

export async function runGoNoGoDraft(
  opportunityId: string,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "pipeline.admin");

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  const org = db.select().from(orgs).where(eq(orgs.id, session.orgId)).get();
  if (!org) return { error: "Org missing." };

  const reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, session.orgId),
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
      orgId: session.orgId,
      opportunityId,
      decision,
      scorecard: JSON.stringify(result),
      rationale: result.summary,
      decidedBy: session.userId,
      decidedAt: new Date().toISOString(),
    })
    .run();

  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true, message: "Eligibility scorecard refreshed." };
}

export async function recordGoNoGoDecision(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "pipeline.admin");
  const opportunityId = String(formData.get("opportunityId") || "");
  const decision = String(formData.get("decision") || "");
  const rationale = String(formData.get("rationale") || "").trim();
  if (!["go", "no_go", "defer"].includes(decision)) {
    return { error: "Choose go, no_go, or defer." };
  }

  const latest = db
    .select()
    .from(goNoGoDecisions)
    .where(
      and(
        eq(goNoGoDecisions.orgId, session.orgId),
        eq(goNoGoDecisions.opportunityId, opportunityId),
      ),
    )
    .all()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];

  db.insert(goNoGoDecisions)
    .values({
      id: nanoid(),
      orgId: session.orgId,
      opportunityId,
      decision,
      scorecard: latest?.scorecard || JSON.stringify({ criteria: [] }),
      rationale,
      decidedBy: session.userId,
      decidedAt: new Date().toISOString(),
    })
    .run();

  db.update(opportunities)
    .set({
      stage: decision === "go" ? "go" : decision === "no_go" ? "no_go" : "triage",
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .run();

  revalidatePath(`/opportunities/${opportunityId}`);
  revalidatePath("/opportunities");
  return { ok: true, message: "Decision recorded." };
}

export async function linkProjectEmployee(formData: FormData): Promise<void> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const projectId = String(formData.get("projectId") || "");
  const employeeId = String(formData.get("employeeId") || "");
  const roleOnProject = String(formData.get("roleOnProject") || "").trim() || null;
  if (!projectId || !employeeId) return;
  const existing = db
    .select()
    .from(projectEmployees)
    .where(
      and(
        eq(projectEmployees.projectId, projectId),
        eq(projectEmployees.employeeId, employeeId),
      ),
    )
    .get();
  if (!existing) {
    db.insert(projectEmployees)
      .values({ projectId, employeeId, roleOnProject })
      .run();
  }
  revalidatePath(`/projects/${projectId}`);
}
