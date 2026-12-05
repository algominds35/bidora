import { and, eq } from "drizzle-orm";
import { buildPursuitBrief } from "@/lib/analysis/brief";
import { aiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  employees,
  opportunities,
  opportunityRequirements,
  orgs,
  projectMatches,
  employeeMatches,
  matchRuns,
  projects,
} from "@/lib/db/schema";
import { evaluateEligibility } from "@/lib/library/eligibility";
import { desc } from "drizzle-orm";

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

/** Assemble a pursuit brief for an org-scoped opportunity (offline-safe). */
export function getOpportunityPursuitBrief(orgId: string, opportunityId: string) {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (!opp) return null;

  const org = db.select().from(orgs).where(eq(orgs.id, orgId)).get();
  const requirements = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  const eligibility = org
    ? evaluateEligibility(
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
          requirements: requirements.map((r) => ({
            category: r.category,
            label: r.label,
            detail: r.detail,
            isKnockout: r.isKnockout,
          })),
        },
      )
    : null;

  const latestRun = db
    .select()
    .from(matchRuns)
    .where(
      and(
        eq(matchRuns.orgId, orgId),
        eq(matchRuns.opportunityId, opportunityId),
      ),
    )
    .orderBy(desc(matchRuns.createdAt))
    .get();

  let projectMatchTop: Array<{ name: string; score: number; explanation: string }> =
    [];
  let employeeMatchTop: Array<{ name: string; score: number; explanation: string }> =
    [];

  if (latestRun) {
    const pms = db
      .select({
        score: projectMatches.score,
        explanation: projectMatches.explanation,
        name: projects.name,
      })
      .from(projectMatches)
      .innerJoin(projects, eq(projects.id, projectMatches.projectId))
      .where(eq(projectMatches.matchRunId, latestRun.id))
      .all()
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    projectMatchTop = pms.map((p) => ({
      name: p.name,
      score: p.score,
      explanation: p.explanation || "",
    }));

    const ems = db
      .select({
        score: employeeMatches.score,
        explanation: employeeMatches.explanation,
        name: employees.fullName,
      })
      .from(employeeMatches)
      .innerJoin(employees, eq(employees.id, employeeMatches.employeeId))
      .where(eq(employeeMatches.matchRunId, latestRun.id))
      .all()
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    employeeMatchTop = ems.map((e) => ({
      name: e.name,
      score: e.score,
      explanation: e.explanation || "",
    }));
  }

  const sources = new Set(requirements.map((r) => r.source));
  const extractionMode = sources.has("seed")
    ? ("seed" as const)
    : sources.has("ai")
      ? ("ai" as const)
      : aiConfigured()
        ? ("ai_pending" as const)
        : ("heuristic" as const);

  return buildPursuitBrief({
    title: opp.title,
    agency: opp.agency,
    location: opp.location,
    dueAt: opp.dueAt,
    setAside: opp.setAside,
    summary: opp.summary,
    extractionMode,
    requirements: requirements.map((r) => ({
      category: r.category,
      label: r.label,
      detail: r.detail || r.label,
      isKnockout: r.isKnockout,
      citationText: r.citationText || "",
      confidence: r.confidence ?? undefined,
    })),
    eligibility,
    projectMatchTop,
    employeeMatchTop,
    risks: opp.isSynthetic
      ? ["Synthetic demo opportunity — not a live SAM.gov notice."]
      : [],
  });
}

export function opportunityContentText(
  orgId: string,
  opportunityId: string,
): string {
  try {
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
    return reqs
      .map((r) => `${r.label} ${r.detail || ""} ${r.citationText || ""}`)
      .join("\n");
  } catch {
    return "";
  }
}

export { parseJsonArray };
