import { eq, sql, and, ne } from "drizzle-orm";
import { db } from "../db";
import {
  applications,
  employees,
  opportunities,
  projects,
} from "../db/schema";

export type DashboardStats = {
  opportunityCount: number;
  byStage: Record<string, number>;
  projectCount: number;
  avgCompleteness: number;
  employeeCount: number;
  packageCount: number;
  upcoming: Array<{
    id: string;
    title: string;
    agency: string | null;
    stage: string;
    dueAt: string | null;
    fitScore: number | null;
  }>;
};

export function getDashboardStats(orgId: string): DashboardStats {
  const oppRows = db
    .select()
    .from(opportunities)
    .where(eq(opportunities.orgId, orgId))
    .all();

  const byStage: Record<string, number> = {};
  for (const row of oppRows) {
    byStage[row.stage] = (byStage[row.stage] || 0) + 1;
  }

  const projectRows = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all();

  const avgCompleteness =
    projectRows.length === 0
      ? 0
      : projectRows.reduce((s, p) => s + (p.completenessScore || 0), 0) /
        projectRows.length;

  const employeeCount = db
    .select({ count: sql<number>`count(*)` })
    .from(employees)
    .where(and(eq(employees.orgId, orgId), eq(employees.isActive, true)))
    .get()?.count;

  const packageCount = db
    .select({ count: sql<number>`count(*)` })
    .from(applications)
    .where(eq(applications.orgId, orgId))
    .get()?.count;

  const upcoming = oppRows
    .filter((o) => o.dueAt && o.stage !== "won" && o.stage !== "lost" && o.stage !== "no_go")
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      title: o.title,
      agency: o.agency,
      stage: o.stage,
      dueAt: o.dueAt,
      fitScore: o.fitScore,
    }));

  return {
    opportunityCount: oppRows.length,
    byStage,
    projectCount: projectRows.length,
    avgCompleteness: Math.round(avgCompleteness),
    employeeCount: Number(employeeCount || 0),
    packageCount: Number(packageCount || 0),
    upcoming,
  };
}

export function listOpportunities(orgId: string) {
  return db
    .select()
    .from(opportunities)
    .where(eq(opportunities.orgId, orgId))
    .all()
    .filter((o) => !o.dismissedAt);
}

export function listProjects(orgId: string) {
  return db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all();
}

export function listEmployees(orgId: string) {
  return db
    .select()
    .from(employees)
    .where(and(eq(employees.orgId, orgId), ne(employees.isActive, false)))
    .all();
}

export function listPackages(orgId: string) {
  return db
    .select()
    .from(applications)
    .where(eq(applications.orgId, orgId))
    .all();
}
