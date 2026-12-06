"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { persistComplianceChecks } from "@/lib/applications/compliance";
import {
  exportApplicationPackageZip,
  exportApplicationPdf,
} from "@/lib/applications/export";
import { populateApplicationFromLibrary } from "@/lib/applications/populate";
import {
  ensureDemoSf330Packages,
  isDemoOrgId,
  resolveApplicationId,
} from "@/lib/applications/resolve";
import { DEFAULT_CHECKLIST, type ChecklistItem } from "@/lib/applications/sf330";
import { db } from "@/lib/db";
import { stableDemoApplicationId } from "@/lib/db/vercel-bootstrap";
import {
  applicationEmployees,
  applicationPartners,
  applicationProjects,
  applicationSections,
  applications,
  auditLogs,
  employees,
  opportunities,
  projects,
} from "@/lib/db/schema";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

/** Heal /tmp demo rows, then map stale nanoid package ids onto this instance. */
async function resolveApplicationForMutation(
  formData: FormData,
): Promise<
  | { ok: true; session: Awaited<ReturnType<typeof requireSession>>; applicationId: string }
  | { ok: false; error: string }
> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
  ensureDemoReady();
  reconcileDbSession(session);
  if (isDemoOrgId(session.orgId)) {
    ensureDemoSf330Packages(session.orgId!);
  }

  const rawId = String(formData.get("applicationId") || "");
  const opportunityId = String(formData.get("opportunityId") || "") || null;
  const applicationId = resolveApplicationId(
    session.orgId!,
    rawId,
    opportunityId,
  );
  if (!applicationId) {
    return { ok: false, error: "Application not found." };
  }
  return { ok: true, session, applicationId };
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function markChecklist(
  checklist: ChecklistItem[],
  key: string,
  done: boolean,
): ChecklistItem[] {
  const base =
    checklist.length > 0
      ? checklist
      : DEFAULT_CHECKLIST.map((c) => ({ ...c }));
  return base.map((item) => (item.key === key ? { ...item, done } : item));
}

export async function createApplicationFromOpportunity(
  opportunityId: string,
  formData?: FormData,
): Promise<void> {
  const session = await requireSession();
  authorize(session, "content.edit");

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId!),
      ),
    )
    .get();
  if (!opp) throw new Error("Opportunity not found");

  const { isSf330Applicable } = await import("@/lib/applications/sf330");
  if (
    !isSf330Applicable({
      title: opp.title,
      summary: opp.summary,
      noticeType: opp.noticeType,
      psc: opp.psc,
    })
  ) {
    throw new Error(
      "SF 330 draft is only created for applicable A/E / qualifications-based solicitations.",
    );
  }

  const existing = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.orgId, session.orgId!),
        eq(applications.opportunityId, opportunityId),
      ),
    )
    .get();
  if (existing) {
    redirect(`/packages/${existing.id}`);
  }

  // Synthetic demo packages use stable ids so Server Actions on another
  // Vercel /tmp instance still find the same row.
  const id =
    opp.isSynthetic && opp.externalId
      ? stableDemoApplicationId(opp.externalId, session.orgId!)
      : nanoid();
  db.insert(applications)
    .values({
      id,
      orgId: session.orgId!,
      opportunityId,
      title: `SF 330 — ${opp.title.slice(0, 60)}`,
      status: "draft",
      formType: "sf330",
      dueAt: opp.dueAt,
      createdBy: session.userId,
      checklist: JSON.stringify(DEFAULT_CHECKLIST),
    })
    .run();

  // Prefer explicit SF 330 selections from Intelligence, then match-run
  // recommendations, then verified completeness fallback.
  const selectedProjectIds = formData
    ? formData.getAll("projectId").map(String).filter(Boolean)
    : [];
  const selectedEmployeeIds = formData
    ? formData.getAll("employeeId").map(String).filter(Boolean)
    : [];

  const { latestMatchRun } = await import("@/lib/queries/library");
  const match = latestMatchRun(session.orgId!, opportunityId);
  const matchedProjectIds = (match?.projectMatches || [])
    .map((p) => p.projectId)
    .slice(0, 5);
  const matchedEmployeeIds = (match?.employeeMatches || [])
    .map((e) => e.employeeId)
    .slice(0, 5);

  const verifiedProjects = db
    .select()
    .from(projects)
    .where(
      and(eq(projects.orgId, session.orgId!), eq(projects.reviewStatus, "verified")),
    )
    .all()
    .filter((p) => !p.archivedAt)
    .sort((a, b) => (b.completenessScore || 0) - (a.completenessScore || 0))
    .slice(0, 5);

  const verifiedEmployees = db
    .select()
    .from(employees)
    .where(
      and(
        eq(employees.orgId, session.orgId!),
        eq(employees.reviewStatus, "verified"),
        eq(employees.isActive, true),
      ),
    )
    .all()
    .filter((e) => !e.archivedAt)
    .slice(0, 5);

  const projectIds =
    selectedProjectIds.length > 0
      ? selectedProjectIds.slice(0, 10)
      : matchedProjectIds.length > 0
        ? matchedProjectIds
        : verifiedProjects.map((p) => p.id);
  const employeeIds =
    selectedEmployeeIds.length > 0
      ? selectedEmployeeIds.slice(0, 10)
      : matchedEmployeeIds.length > 0
        ? matchedEmployeeIds
        : verifiedEmployees.map((e) => e.id);

  populateApplicationFromLibrary({
    applicationId: id,
    orgId: session.orgId!,
    projectIds,
    employeeIds,
  });
  persistComplianceChecks(id, session.orgId!);

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "application.created",
      entityType: "application",
      entityId: id,
      meta: JSON.stringify({ opportunityId }),
    })
    .run();

  revalidatePath("/packages");
  redirect(`/packages/${id}`);
}

export async function ensureDemoApplication(): Promise<string> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
  ensureDemoReady();
  reconcileDbSession(session);
  ensureDemoSf330Packages(session.orgId!);

  // Prefer the Space Force demo package (matches the Northridge walkthrough).
  const spaceForce = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.orgId, session.orgId!),
        eq(opportunities.externalId, "DEMO-SAM-018"),
      ),
    )
    .get();

  const goOpp =
    spaceForce ||
    db
      .select()
      .from(opportunities)
      .where(
        and(
          eq(opportunities.orgId, session.orgId!),
          eq(opportunities.stage, "go"),
        ),
      )
      .get();

  if (!goOpp) {
    throw new Error("No Go opportunity found for demo path");
  }

  let app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.orgId, session.orgId!),
        eq(applications.opportunityId, goOpp.id),
      ),
    )
    .get();

  if (!app) {
    const id =
      goOpp.isSynthetic && goOpp.externalId
        ? stableDemoApplicationId(goOpp.externalId, session.orgId!)
        : nanoid();
    db.insert(applications)
      .values({
        id,
        orgId: session.orgId!,
        opportunityId: goOpp.id,
        title: `SF 330 — ${goOpp.title.slice(0, 60)}`,
        status: "draft",
        formType: "sf330",
        dueAt: goOpp.dueAt,
        createdBy: session.userId,
        checklist: JSON.stringify(DEFAULT_CHECKLIST),
      })
      .run();
    app = db.select().from(applications).where(eq(applications.id, id)).get()!;
  }

  const verifiedProjects = db
    .select()
    .from(projects)
    .where(
      and(eq(projects.orgId, session.orgId!), eq(projects.reviewStatus, "verified")),
    )
    .all()
    .filter((p) => !p.archivedAt)
    .sort((a, b) => (b.completenessScore || 0) - (a.completenessScore || 0))
    .slice(0, 4);

  const verifiedEmployees = db
    .select()
    .from(employees)
    .where(
      and(
        eq(employees.orgId, session.orgId!),
        eq(employees.reviewStatus, "verified"),
        eq(employees.isActive, true),
      ),
    )
    .all()
    .filter((e) => !e.archivedAt)
    .slice(0, 4);

  populateApplicationFromLibrary({
    applicationId: app.id,
    orgId: session.orgId!,
    projectIds: verifiedProjects.map((p) => p.id),
    employeeIds: verifiedEmployees.map((e) => e.id),
  });
  persistComplianceChecks(app.id, session.orgId!);
  return app.id;
}

export async function startDemoApplicationPath(): Promise<void> {
  const id = await ensureDemoApplication();
  redirect(`/packages/${id}?demo=1&step=prepare`);
}

export async function saveApplicationSelections(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;

  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };
  if (app.status === "final" || app.status === "submitted") {
    return { error: "Finalized applications are locked. Create a new version via export after unlocking is not supported — clone later." };
  }

  const projectIds = formData.getAll("projectIds").map(String);
  const employeeIds = formData.getAll("employeeIds").map(String);

  populateApplicationFromLibrary({
    applicationId,
    orgId: session.orgId!,
    projectIds,
    employeeIds,
  });
  persistComplianceChecks(applicationId, session.orgId!);

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "application.selections_saved",
      entityType: "application",
      entityId: applicationId,
      meta: JSON.stringify({
        projectCount: projectIds.length,
        employeeCount: employeeIds.length,
      }),
    })
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Selections saved and sections re-populated from verified library." };
}

export async function updateSectionFields(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const sectionKey = String(formData.get("sectionKey") || "");
  const rawFields = String(formData.get("fieldsJson") || "{}");

  const section = db
    .select()
    .from(applicationSections)
    .where(
      and(
        eq(applicationSections.applicationId, applicationId),
        eq(applicationSections.sectionKey, sectionKey),
      ),
    )
    .get();
  if (!section) return { error: "Section not found." };

  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };
  if (app.status === "final" || app.status === "submitted") {
    return { error: "Finalized applications are locked." };
  }

  let patch: Record<string, unknown> = {};
  try {
    patch = JSON.parse(rawFields) as Record<string, unknown>;
  } catch {
    return { error: "Invalid field payload." };
  }

  // Never allow setting a fabricated signature through the form.
  if (sectionKey === "sf330_i") {
    delete patch.signed;
    delete patch.signatureDate;
    patch.signed = false;
    patch.signatureDate = "";
  }
  if (sectionKey === "sf330_part2" && patch.signature) {
    patch.signature = {
      ...(typeof patch.signature === "object" && patch.signature
        ? (patch.signature as Record<string, unknown>)
        : {}),
      signed: false,
      signedAt: null,
      note: "Signature intentionally blank — Bidora never fabricates signatures or certifications.",
    };
  }

  const content = {
    ...parseJson<Record<string, unknown>>(section.content, {}),
    ...patch,
  };

  let verificationStatus = section.verificationStatus;
  if (sectionKey === "sf330_h") {
    verificationStatus = String(content.narrative || "").trim()
      ? "unverified"
      : "missing";
  }
  if (sectionKey === "sf330_b") {
    verificationStatus = String(content.contactName || "").trim()
      ? "unverified"
      : "missing";
  }
  if (sectionKey === "sf330_i") {
    verificationStatus = String(content.representativeName || "").trim()
      ? "unverified"
      : "missing";
  }

  db.update(applicationSections)
    .set({
      content: JSON.stringify(content),
      verificationStatus,
      source: sectionKey === "sf330_h" ? "user" : section.source,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applicationSections.id, section.id))
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Section saved." };
}

export async function draftSectionHAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;

  const { draftSectionHNarrative } = await import(
    "@/lib/applications/section-h-ai"
  );
  const result = await draftSectionHNarrative({
    applicationId,
    orgId: session.orgId!,
  });
  if (!result.ok || !result.narrative) {
    return { error: result.error || "Could not draft Section H." };
  }

  const section = db
    .select()
    .from(applicationSections)
    .where(
      and(
        eq(applicationSections.applicationId, applicationId),
        eq(applicationSections.sectionKey, "sf330_h"),
      ),
    )
    .get();
  if (!section) return { error: "Section H not found — populate the package first." };

  const content = parseJson<Record<string, unknown>>(section.content, {});
  const next = {
    ...content,
    narrative: result.narrative,
    aiDraft: result.narrative,
    aiDraftAt: new Date().toISOString(),
    aiModel: result.model || null,
  };

  db.update(applicationSections)
    .set({
      content: JSON.stringify(next),
      verificationStatus: "unverified",
      source: "user",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applicationSections.id, section.id))
    .run();

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "application.section_h_ai_draft",
      entityType: "application",
      entityId: applicationId,
      meta: JSON.stringify({
        model: result.model,
        factCount: result.usedVerifiedFacts.length,
      }),
    })
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return {
    ok: true,
    message:
      "AI draft inserted into Section H — review carefully before approval. No qualifications were invented.",
  };
}

export async function updateSectionNarrative(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const sectionKey = String(formData.get("sectionKey") || "");
  const narrative = String(formData.get("narrative") || "");

  const section = db
    .select()
    .from(applicationSections)
    .where(
      and(
        eq(applicationSections.applicationId, applicationId),
        eq(applicationSections.sectionKey, sectionKey),
      ),
    )
    .get();
  if (!section) return { error: "Section not found." };

  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };

  const content = parseJson<Record<string, unknown>>(section.content, {});
  content.narrative = narrative;

  db.update(applicationSections)
    .set({
      content: JSON.stringify(content),
      source: "user",
      verificationStatus: narrative.trim() ? "unverified" : "missing",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applicationSections.id, section.id))
    .run();

  db.update(applications)
    .set({
      checklist: JSON.stringify(
        markChecklist(
          parseJson(app.checklist, DEFAULT_CHECKLIST),
          "review_part1",
          true,
        ),
      ),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, applicationId))
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Section updated." };
}

export async function refreshCompliance(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };

  const issues = persistComplianceChecks(applicationId, session.orgId!);
  const blocking = issues.filter(
    (i) => i.severity === "block" && i.status === "fail",
  );
  const checklist = markChecklist(
    parseJson(app.checklist, DEFAULT_CHECKLIST),
    "compliance_pass",
    blocking.length === 0,
  );
  // Also mark review flags when sections exist
  const withReviews = markChecklist(
    markChecklist(checklist, "review_part1", true),
    "review_part2",
    true,
  );

  db.update(applications)
    .set({
      checklist: JSON.stringify(withReviews),
      status: app.status === "draft" ? "in_review" : app.status,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, applicationId))
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return {
    ok: true,
    message: `Compliance refreshed — ${blocking.length} blocking issue(s).`,
  };
}

export async function approveApplication(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const confirm = String(formData.get("confirmApproval") || "");
  if (confirm !== "APPROVE") {
    return {
      error:
        "Type APPROVE to confirm. Human approval is mandatory before finalize.",
    };
  }

  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;

  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };

  const issues = persistComplianceChecks(applicationId, session.orgId!);
  const blocking = issues.filter(
    (i) =>
      i.severity === "block" &&
      i.status === "fail" &&
      i.checkKey !== "human_approval",
  );
  if (blocking.length > 0) {
    return {
      error: `Cannot approve with ${blocking.length} blocking issue(s). Resolve compliance first.`,
    };
  }

  const checklist = markChecklist(
    markChecklist(
      parseJson(app.checklist, DEFAULT_CHECKLIST),
      "human_approve",
      true,
    ),
    "compliance_pass",
    true,
  );

  db.update(applications)
    .set({
      status: "approved",
      approvedBy: session.userId,
      approvedAt: new Date().toISOString(),
      checklist: JSON.stringify(checklist),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, applicationId))
    .run();

  // Re-run checks so human_approval passes
  persistComplianceChecks(applicationId, session.orgId!);

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "application.approved",
      entityType: "application",
      entityId: applicationId,
      meta: JSON.stringify({ note: "Explicit human approval" }),
    })
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Application approved. You may finalize and export." };
}

export async function finalizeApplication(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };
  if (!app.approvedAt) {
    return { error: "Human approval required before finalize." };
  }

  await exportApplicationPdf({
    applicationId,
    orgId: session.orgId!,
    userId: session.userId,
    note: "Finalize export",
  });

  db.update(applications)
    .set({
      status: "final",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, applicationId))
    .run();

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "application.finalized",
      entityType: "application",
      entityId: applicationId,
    })
    .run();

  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Finalized with versioned PDF. Signature still blank for human wet/digital sign." };
}

export async function exportPdfAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const result = await exportApplicationPdf({
    applicationId,
    orgId: session.orgId!,
    userId: session.userId,
  });
  const app = db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .get();
  if (app) {
    db.update(applications)
      .set({
        checklist: JSON.stringify(
          markChecklist(
            parseJson(app.checklist, DEFAULT_CHECKLIST),
            "export_package",
            true,
          ),
        ),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(applications.id, applicationId))
      .run();
  }
  revalidatePath(`/packages/${applicationId}`);
  redirect(`/api/exports/${result.versionId}`);
}

export async function exportZipAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;
  const result = await exportApplicationPackageZip({
    applicationId,
    orgId: session.orgId!,
    userId: session.userId,
  });
  const app = db
    .select()
    .from(applications)
    .where(eq(applications.id, applicationId))
    .get();
  if (app) {
    db.update(applications)
      .set({
        checklist: JSON.stringify(
          markChecklist(
            parseJson(app.checklist, DEFAULT_CHECKLIST),
            "export_package",
            true,
          ),
        ),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(applications.id, applicationId))
      .run();
  }
  revalidatePath(`/packages/${applicationId}`);
  // Use a query param route via storage key basename
  redirect(
    `/api/exports/package?key=${encodeURIComponent(result.storageKey)}`,
  );
}

export async function addPartner(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const partnerName = String(formData.get("partnerName") || "").trim();
  if (!partnerName) return { error: "Partner name required." };

  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return { error: resolved.error };
  const { session, applicationId } = resolved;

  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.orgId, session.orgId!),
      ),
    )
    .get();
  if (!app) return { error: "Application not found." };

  db.insert(applicationPartners)
    .values({
      id: nanoid(),
      applicationId,
      orgId: session.orgId!,
      partnerName,
      role: String(formData.get("role") || "subconsultant"),
      disciplines: JSON.stringify(
        String(formData.get("disciplines") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
      contactName: String(formData.get("contactName") || "") || null,
      notes: String(formData.get("notes") || "") || null,
    })
    .run();

  populateApplicationFromLibrary({
    applicationId,
    orgId: session.orgId!,
  });
  persistComplianceChecks(applicationId, session.orgId!);
  revalidatePath(`/packages/${applicationId}`);
  return { ok: true, message: "Partner/subconsultant associated." };
}

export async function removePartner(formData: FormData): Promise<void> {
  const resolved = await resolveApplicationForMutation(formData);
  if (!resolved.ok) return;
  const { session, applicationId } = resolved;
  const partnerId = String(formData.get("partnerId") || "");
  db.delete(applicationPartners)
    .where(eq(applicationPartners.id, partnerId))
    .run();
  populateApplicationFromLibrary({
    applicationId,
    orgId: session.orgId!,
  });
  revalidatePath(`/packages/${applicationId}`);
}

// silence unused import warnings for junction tables used indirectly
void applicationProjects;
void applicationEmployees;
