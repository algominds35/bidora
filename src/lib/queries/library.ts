import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  employeeMatches,
  employees,
  goNoGoDecisions,
  importReviewItems,
  matchRuns,
  orgOffices,
  orgs,
  projectEmployees,
  projectMatches,
  projects,
} from "@/lib/db/schema";
import { scoreEmployeeCompleteness } from "@/lib/library/completeness";

export function listProjects(
  orgId: string,
  opts: { q?: string; includeArchived?: boolean; typology?: string } = {},
) {
  let rows = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .orderBy(desc(projects.updatedAt))
    .all();
  if (!opts.includeArchived) rows = rows.filter((r) => !r.archivedAt);
  if (opts.typology) rows = rows.filter((r) => r.typology === opts.typology);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.ownerClient || "").toLowerCase().includes(q) ||
        (r.scopeSummary || "").toLowerCase().includes(q) ||
        (r.typology || "").toLowerCase().includes(q),
    );
  }
  return rows;
}

export function getProject(orgId: string, id: string) {
  return db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.orgId, orgId)))
    .get();
}

export function listProjectPeople(projectId: string) {
  return db
    .select({
      employeeId: employees.id,
      fullName: employees.fullName,
      title: employees.title,
      roleOnProject: projectEmployees.roleOnProject,
    })
    .from(projectEmployees)
    .innerJoin(employees, eq(employees.id, projectEmployees.employeeId))
    .where(eq(projectEmployees.projectId, projectId))
    .all();
}

export function listEmployees(
  orgId: string,
  opts: { q?: string; includeArchived?: boolean } = {},
) {
  let rows = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, orgId))
    .all();
  if (!opts.includeArchived) rows = rows.filter((r) => !r.archivedAt && r.isActive);
  if (opts.q) {
    const q = opts.q.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        (r.title || "").toLowerCase().includes(q) ||
        (r.resumeSummary || "").toLowerCase().includes(q),
    );
  }
  return rows.map((r) => ({
    ...r,
    completenessScore: scoreEmployeeCompleteness(r).score,
  }));
}

export function getEmployee(orgId: string, id: string) {
  return db
    .select()
    .from(employees)
    .where(and(eq(employees.id, id), eq(employees.orgId, orgId)))
    .get();
}

export function getFirmProfile(orgId: string) {
  const org = db.select().from(orgs).where(eq(orgs.id, orgId)).get();
  const offices = db
    .select()
    .from(orgOffices)
    .where(eq(orgOffices.orgId, orgId))
    .all();
  return { org, offices };
}

export function latestMatchRun(orgId: string, opportunityId: string) {
  const run = db
    .select()
    .from(matchRuns)
    .where(
      and(
        eq(matchRuns.orgId, orgId),
        eq(matchRuns.opportunityId, opportunityId),
      ),
    )
    .orderBy(desc(matchRuns.createdAt))
    .all()[0];
  if (!run) return null;

  const pMatches = db
    .select({
      id: projectMatches.id,
      score: projectMatches.score,
      explanation: projectMatches.explanation,
      criteriaHits: projectMatches.criteriaHits,
      projectId: projects.id,
      projectName: projects.name,
      typology: projects.typology,
      disciplines: projects.disciplines,
      scopeSummary: projects.scopeSummary,
      firmRole: projects.firmRole,
      squareFootage: projects.squareFootage,
      locationState: projects.locationState,
      locationCity: projects.locationCity,
      completenessScore: projects.completenessScore,
      isSynthetic: projects.isSynthetic,
      coverImageUrl: projects.coverImageUrl,
      constructionCost: projects.constructionCost,
      completionYear: projects.completionYear,
      ownerClient: projects.ownerClient,
    })
    .from(projectMatches)
    .innerJoin(projects, eq(projects.id, projectMatches.projectId))
    .where(eq(projectMatches.matchRunId, run.id))
    .orderBy(desc(projectMatches.score))
    .all();

  const eMatches = db
    .select({
      id: employeeMatches.id,
      score: employeeMatches.score,
      explanation: employeeMatches.explanation,
      criteriaHits: employeeMatches.criteriaHits,
      employeeId: employees.id,
      fullName: employees.fullName,
      title: employees.title,
      disciplines: employees.disciplines,
      licenses: employees.licenses,
      certifications: employees.certifications,
      resumeSummary: employees.resumeSummary,
      isSynthetic: employees.isSynthetic,
      photoUrl: employees.photoUrl,
      yearsExperience: employees.yearsExperience,
    })
    .from(employeeMatches)
    .innerJoin(employees, eq(employees.id, employeeMatches.employeeId))
    .where(eq(employeeMatches.matchRunId, run.id))
    .orderBy(desc(employeeMatches.score))
    .all();

  return { run, projectMatches: pMatches, employeeMatches: eMatches };
}

export function latestGoNoGo(orgId: string, opportunityId: string) {
  return db
    .select()
    .from(goNoGoDecisions)
    .where(
      and(
        eq(goNoGoDecisions.orgId, orgId),
        eq(goNoGoDecisions.opportunityId, opportunityId),
      ),
    )
    .orderBy(desc(goNoGoDecisions.createdAt))
    .all()[0];
}

/** Latest mandatory failure counts per opportunity (0 when no scorecard). */
export function eligibilityFailCountsByOpportunity(
  orgId: string,
): Record<string, number> {
  const rows = db
    .select()
    .from(goNoGoDecisions)
    .where(eq(goNoGoDecisions.orgId, orgId))
    .orderBy(desc(goNoGoDecisions.createdAt))
    .all();
  const out: Record<string, number> = {};
  for (const row of rows) {
    if (out[row.opportunityId] != null) continue;
    let count = 0;
    if (row.scorecard) {
      try {
        const parsed = JSON.parse(row.scorecard) as {
          mandatoryFailures?: unknown[];
        };
        count = Array.isArray(parsed.mandatoryFailures)
          ? parsed.mandatoryFailures.length
          : 0;
      } catch {
        count = 0;
      }
    }
    out[row.opportunityId] = count;
  }
  return out;
}

export function listReviewQueue(orgId: string) {
  return db
    .select()
    .from(importReviewItems)
    .where(
      and(
        eq(importReviewItems.orgId, orgId),
        eq(importReviewItems.status, "needs_review"),
      ),
    )
    .orderBy(desc(importReviewItems.createdAt))
    .all();
}

export function libraryGapSummary(orgId: string) {
  const projectRows = listProjects(orgId);
  const people = listEmployees(orgId);
  const avgProject =
    projectRows.length === 0
      ? 0
      : Math.round(
          projectRows.reduce((s, p) => s + (p.completenessScore || 0), 0) /
            projectRows.length,
        );
  const avgPeople =
    people.length === 0
      ? 0
      : Math.round(
          people.reduce((s, p) => s + p.completenessScore, 0) / people.length,
        );
  const thin = projectRows.filter((p) => (p.completenessScore || 0) < 60);
  return {
    projectCount: projectRows.length,
    peopleCount: people.length,
    avgProjectCompleteness: avgProject,
    avgPeopleCompleteness: avgPeople,
    thinProjects: thin.slice(0, 5),
  };
}
