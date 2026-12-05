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
  strongFitCount: number;
  dueSoonCount: number;
  needsTriageCount: number;
  estimatedValueSum: number;
  estimatedValueCount: number;
  avgFitScore: number | null;
  upcoming: Array<{
    id: string;
    title: string;
    agency: string | null;
    stage: string;
    dueAt: string | null;
    fitScore: number | null;
    estimatedValue: number | null;
    isSynthetic: boolean;
  }>;
  actions: Array<{
    id: string;
    kind: "deadline" | "triage" | "strong_fit" | "library";
    title: string;
    detail: string;
    href: string;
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

  const open = oppRows.filter(
    (o) => o.stage !== "won" && o.stage !== "lost" && o.stage !== "no_go",
  );
  const now = Date.now();
  const fourteenDays = 14 * 86400000;
  const dueSoon = open.filter((o) => {
    if (!o.dueAt) return false;
    const t = new Date(o.dueAt).getTime();
    return t >= now && t <= now + fourteenDays;
  });
  const strongFit = open.filter(
    (o) => o.fitScore != null && o.fitScore >= 70,
  );
  const needsTriage = open.filter(
    (o) => o.stage === "new" || o.stage === "triage",
  );
  const withValue = open.filter(
    (o) => o.estimatedValue != null && Number.isFinite(o.estimatedValue),
  );
  const estimatedValueSum = withValue.reduce(
    (s, o) => s + (o.estimatedValue || 0),
    0,
  );
  const scored = open.filter((o) => o.fitScore != null);
  const avgFitScore =
    scored.length === 0
      ? null
      : Math.round(
          scored.reduce((s, o) => s + (o.fitScore || 0), 0) / scored.length,
        );

  const upcoming = open
    .filter((o) => o.dueAt)
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      title: o.title,
      agency: o.agency,
      stage: o.stage,
      dueAt: o.dueAt,
      fitScore: o.fitScore,
      estimatedValue: o.estimatedValue,
      isSynthetic: Boolean(o.isSynthetic),
    }));

  const actions: DashboardStats["actions"] = [];
  if (dueSoon.length > 0) {
    const first = dueSoon.sort((a, b) =>
      String(a.dueAt).localeCompare(String(b.dueAt)),
    )[0];
    actions.push({
      id: "deadline",
      kind: "deadline",
      title: `${dueSoon.length} deadline${dueSoon.length === 1 ? "" : "s"} in 14 days`,
      detail: first
        ? `Next: ${first.title.slice(0, 56)}`
        : "Review due dates in Pipeline",
      href: "/opportunities",
    });
  }
  if (needsTriage.length > 0) {
    actions.push({
      id: "triage",
      kind: "triage",
      title: `${needsTriage.length} need triage`,
      detail: "New / Triage stages waiting for go–no-go",
      href: "/opportunities",
    });
  }
  if (strongFit.length > 0) {
    actions.push({
      id: "strong_fit",
      kind: "strong_fit",
      title: `${strongFit.length} strong-fit pursuits`,
      detail: "Stored fit ≥ 70% — prioritize pursuit owners",
      href: "/opportunities",
    });
  }
  if (projectRows.length === 0 || Number(employeeCount || 0) === 0) {
    actions.push({
      id: "library",
      kind: "library",
      title: "Library gaps limit match quality",
      detail:
        projectRows.length === 0
          ? "Add past-performance projects to improve Fit"
          : "Add people profiles for SF 330 staffing",
      href: projectRows.length === 0 ? "/projects" : "/people",
    });
  }

  return {
    opportunityCount: oppRows.length,
    byStage,
    projectCount: projectRows.length,
    avgCompleteness: Math.round(avgCompleteness),
    employeeCount: Number(employeeCount || 0),
    packageCount: Number(packageCount || 0),
    strongFitCount: strongFit.length,
    dueSoonCount: dueSoon.length,
    needsTriageCount: needsTriage.length,
    estimatedValueSum,
    estimatedValueCount: withValue.length,
    avgFitScore,
    upcoming,
    actions,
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
