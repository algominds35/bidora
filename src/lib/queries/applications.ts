import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  applicationChecks,
  applicationEmployees,
  applicationPartners,
  applicationProjects,
  applicationSections,
  applicationVersions,
  applications,
  employees,
  opportunities,
  opportunityRequirements,
  projects,
} from "@/lib/db/schema";
import { DEFAULT_CHECKLIST, type ChecklistItem } from "@/lib/applications/sf330";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function listApplications(orgId: string) {
  const rows = db
    .select({
      application: applications,
      opportunity: opportunities,
    })
    .from(applications)
    .leftJoin(
      opportunities,
      eq(applications.opportunityId, opportunities.id),
    )
    .where(eq(applications.orgId, orgId))
    .orderBy(desc(applications.updatedAt))
    .all();

  return rows.map((r) => ({
    ...r.application,
    opportunityTitle: r.opportunity?.title ?? null,
    opportunityAgency: r.opportunity?.agency ?? null,
    isSynthetic: r.opportunity?.isSynthetic ?? false,
  }));
}

export function getApplicationWorkspace(orgId: string, applicationId: string) {
  const app = db
    .select()
    .from(applications)
    .where(
      and(eq(applications.id, applicationId), eq(applications.orgId, orgId)),
    )
    .get();
  if (!app) return null;

  const opportunity = app.opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(eq(opportunities.id, app.opportunityId))
        .get()
    : null;

  const sections = db
    .select()
    .from(applicationSections)
    .where(eq(applicationSections.applicationId, applicationId))
    .orderBy(asc(applicationSections.sortOrder))
    .all()
    .map((s) => ({
      ...s,
      contentParsed: parseJson<Record<string, unknown>>(s.content, {}),
    }));

  const selectedProjectIds = new Set(
    db
      .select()
      .from(applicationProjects)
      .where(eq(applicationProjects.applicationId, applicationId))
      .all()
      .map((r) => r.projectId),
  );

  const selectedEmployeeIds = new Set(
    db
      .select()
      .from(applicationEmployees)
      .where(eq(applicationEmployees.applicationId, applicationId))
      .all()
      .map((r) => r.employeeId),
  );

  const libraryProjects = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all()
    .filter((p) => !p.archivedAt)
    .map((p) => ({
      ...p,
      selected: selectedProjectIds.has(p.id),
    }));

  const libraryEmployees = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, orgId))
    .all()
    .filter((e) => e.isActive && !e.archivedAt)
    .map((e) => ({
      ...e,
      selected: selectedEmployeeIds.has(e.id),
    }));

  const checks = db
    .select()
    .from(applicationChecks)
    .where(eq(applicationChecks.applicationId, applicationId))
    .all()
    .map((c) => ({
      ...c,
      citationParsed: parseJson(c.citation, null),
    }));

  const versions = db
    .select()
    .from(applicationVersions)
    .where(eq(applicationVersions.applicationId, applicationId))
    .orderBy(desc(applicationVersions.version))
    .all();

  const partners = db
    .select()
    .from(applicationPartners)
    .where(eq(applicationPartners.applicationId, applicationId))
    .all();

  const requirements = app.opportunityId
    ? db
        .select()
        .from(opportunityRequirements)
        .where(eq(opportunityRequirements.opportunityId, app.opportunityId))
        .all()
    : [];

  const checklist = parseJson<ChecklistItem[]>(
    app.checklist,
    DEFAULT_CHECKLIST,
  );

  const blockingFails = checks.filter(
    (c) => c.severity === "block" && c.status === "fail",
  ).length;
  const judgmentCount = checks.filter((c) => c.issueKind === "judgment").length;

  return {
    application: app,
    opportunity,
    sections,
    libraryProjects,
    libraryEmployees,
    checks,
    versions,
    partners,
    requirements,
    checklist,
    stats: {
      blockingFails,
      judgmentCount,
      selectedProjects: selectedProjectIds.size,
      selectedEmployees: selectedEmployeeIds.size,
    },
  };
}
