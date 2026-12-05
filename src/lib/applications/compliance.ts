import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import {
  applicationChecks,
  applicationEmployees,
  applicationProjects,
  applicationSections,
  applications,
  employees,
  opportunities,
  opportunityRequirements,
  orgs,
  projects,
} from "@/lib/db/schema";

export type ComplianceIssue = {
  checkKey: string;
  severity: "info" | "warn" | "block";
  status: "pass" | "fail" | "unknown" | "judgment";
  issueKind: "deterministic" | "judgment";
  message: string;
  requirementId?: string | null;
  sectionKey?: string | null;
  citation?: Record<string, unknown> | null;
};

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Build compliance matrix: requirements ↔ evidence, plus structural SF 330 checks.
 * Deterministic issues = missing data / verification flags.
 * Judgment issues = evaluation-factor coverage that needs human review.
 */
export function buildComplianceMatrix(
  applicationId: string,
  orgId: string,
): ComplianceIssue[] {
  const app = db
    .select()
    .from(applications)
    .where(
      and(eq(applications.id, applicationId), eq(applications.orgId, orgId)),
    )
    .get();
  if (!app) return [];

  const org = db.select().from(orgs).where(eq(orgs.id, orgId)).get();
  const sections = db
    .select()
    .from(applicationSections)
    .where(eq(applicationSections.applicationId, applicationId))
    .all();
  const sectionByKey = Object.fromEntries(
    sections.map((s) => [s.sectionKey, s]),
  );

  const selectedProjects = db
    .select({ project: projects })
    .from(applicationProjects)
    .innerJoin(projects, eq(applicationProjects.projectId, projects.id))
    .where(eq(applicationProjects.applicationId, applicationId))
    .all()
    .map((r) => r.project);

  const selectedEmployees = db
    .select({ employee: employees })
    .from(applicationEmployees)
    .innerJoin(employees, eq(applicationEmployees.employeeId, employees.id))
    .where(eq(applicationEmployees.applicationId, applicationId))
    .all()
    .map((r) => r.employee);

  const issues: ComplianceIssue[] = [];

  // Structural / deterministic
  const projectsSection = sectionByKey["sf330_f"];
  if (!projectsSection || selectedProjects.length === 0) {
    issues.push({
      checkKey: "section_f_projects",
      severity: "block",
      status: "fail",
      issueKind: "deterministic",
      message: "Section F has no selected example projects.",
      sectionKey: "sf330_f",
    });
  } else {
    issues.push({
      checkKey: "section_f_projects",
      severity: "info",
      status: "pass",
      issueKind: "deterministic",
      message: `${selectedProjects.length} example project(s) selected.`,
      sectionKey: "sf330_f",
    });
  }

  if (selectedEmployees.length === 0) {
    issues.push({
      checkKey: "section_e_personnel",
      severity: "block",
      status: "fail",
      issueKind: "deterministic",
      message: "Section E has no selected key personnel.",
      sectionKey: "sf330_e",
    });
  } else {
    issues.push({
      checkKey: "section_e_personnel",
      severity: "info",
      status: "pass",
      issueKind: "deterministic",
      message: `${selectedEmployees.length} key person(s) selected.`,
      sectionKey: "sf330_e",
    });
  }

  for (const p of selectedProjects) {
    if (p.reviewStatus !== "verified") {
      issues.push({
        checkKey: `project_unverified_${p.id}`,
        severity: "warn",
        status: "fail",
        issueKind: "deterministic",
        message: `Project “${p.name}” is ${p.reviewStatus || "unverified"} — highlight and confirm before submit.`,
        sectionKey: "sf330_f",
        citation: { projectId: p.id },
      });
    }
    if (!p.ownerClient || !p.completionYear) {
      issues.push({
        checkKey: `project_incomplete_${p.id}`,
        severity: "warn",
        status: "fail",
        issueKind: "deterministic",
        message: `Project “${p.name}” missing owner and/or completion year.`,
        sectionKey: "sf330_f",
        citation: { projectId: p.id },
      });
    }
  }

  for (const e of selectedEmployees) {
    if (e.reviewStatus !== "verified") {
      issues.push({
        checkKey: `employee_unverified_${e.id}`,
        severity: "warn",
        status: "fail",
        issueKind: "deterministic",
        message: `Personnel “${e.fullName}” is ${e.reviewStatus || "unverified"}.`,
        sectionKey: "sf330_e",
        citation: { employeeId: e.id },
      });
    }
    const licenses = parseJson<unknown[]>(e.licenses, []);
    if (licenses.length === 0) {
      issues.push({
        checkKey: `employee_licenses_${e.id}`,
        severity: "warn",
        status: "fail",
        issueKind: "deterministic",
        message: `Personnel “${e.fullName}” has no licenses on file — do not invent credentials.`,
        sectionKey: "sf330_e",
        citation: { employeeId: e.id },
      });
    }
  }

  // Firm / Part II
  if (!org?.uei) {
    issues.push({
      checkKey: "part2_uei",
      severity: "block",
      status: "fail",
      issueKind: "deterministic",
      message: "Part II missing UEI on firm profile.",
      sectionKey: "sf330_part2",
    });
  } else {
    issues.push({
      checkKey: "part2_uei",
      severity: "info",
      status: "pass",
      issueKind: "deterministic",
      message: `UEI present (${org.uei}).`,
      sectionKey: "sf330_part2",
    });
  }

  if (!org?.samRegistrationStatus || org.samRegistrationStatus === "unknown") {
    issues.push({
      checkKey: "part2_sam",
      severity: "warn",
      status: "fail",
      issueKind: "deterministic",
      message: "SAM registration status not verified on firm profile.",
      sectionKey: "sf330_part2",
    });
  }

  // Signature must remain unsigned in export
  issues.push({
    checkKey: "signature_blank",
    severity: "info",
    status: "pass",
    issueKind: "deterministic",
    message:
      "Signature block remains blank by design — Bidora never fabricates signatures.",
    sectionKey: "sf330_part2",
  });

  if (!app.approvedAt) {
    issues.push({
      checkKey: "human_approval",
      severity: "block",
      status: "fail",
      issueKind: "deterministic",
      message: "Human approval required before finalize / package export as final.",
      sectionKey: null,
    });
  } else {
    issues.push({
      checkKey: "human_approval",
      severity: "info",
      status: "pass",
      issueKind: "deterministic",
      message: `Approved by ${app.approvedBy || "user"} at ${app.approvedAt}.`,
      sectionKey: null,
    });
  }

  // Requirement ↔ evidence (judgment for soft factors)
  if (app.opportunityId) {
    const reqs = db
      .select()
      .from(opportunityRequirements)
      .where(eq(opportunityRequirements.opportunityId, app.opportunityId))
      .all();

    const opp = db
      .select()
      .from(opportunities)
      .where(eq(opportunities.id, app.opportunityId))
      .get();

    // If no structured requirements, seed judgment checks from opportunity text keywords
    if (reqs.length === 0 && opp) {
      const hay = `${opp.title} ${opp.summary || ""} ${opp.agency || ""}`.toLowerCase();
      const softFactors = [
        {
          key: "eval_past_performance",
          label: "Past performance relevance",
          sectionKey: "sf330_f",
          evidence: selectedProjects.length > 0,
        },
        {
          key: "eval_key_personnel",
          label: "Key personnel qualifications",
          sectionKey: "sf330_e",
          evidence: selectedEmployees.length > 0,
        },
        {
          key: "eval_team_org",
          label: "Team organization / capacity",
          sectionKey: "sf330_c",
          evidence: Boolean(org?.name),
        },
      ];
      for (const f of softFactors) {
        issues.push({
          checkKey: f.key,
          severity: "warn",
          status: f.evidence ? "judgment" : "fail",
          issueKind: "judgment",
          message: f.evidence
            ? `Judgment: confirm “${f.label}” coverage against solicitation evaluation factors.`
            : `Judgment: no evidence yet for “${f.label}”.`,
          sectionKey: f.sectionKey,
          citation: { opportunityId: opp.id, hint: hay.slice(0, 120) },
        });
      }
    }

    for (const req of reqs) {
      const label = req.label.toLowerCase();
      const detail = `${req.label} ${req.detail || ""}`.toLowerCase();
      let evidenceSection: string | null = null;
      let evidenceOk = false;

      if (
        label.includes("personnel") ||
        label.includes("resume") ||
        label.includes("license") ||
        detail.includes("key person")
      ) {
        evidenceSection = "sf330_e";
        evidenceOk = selectedEmployees.length > 0;
      } else if (
        label.includes("project") ||
        label.includes("past performance") ||
        label.includes("experience")
      ) {
        evidenceSection = "sf330_f";
        evidenceOk = selectedProjects.length > 0;
      } else if (
        label.includes("sam") ||
        label.includes("uei") ||
        label.includes("registration")
      ) {
        evidenceSection = "sf330_part2";
        evidenceOk = Boolean(org?.uei && org.samRegistrationStatus);
      } else {
        evidenceSection = "sf330_h";
        evidenceOk = false;
      }

      const isKnockout = Boolean(req.isKnockout);
      if (isKnockout) {
        issues.push({
          checkKey: `req_${req.id}`,
          severity: evidenceOk ? "info" : "block",
          status: evidenceOk ? "pass" : "fail",
          issueKind: "deterministic",
          message: evidenceOk
            ? `Knockout requirement “${req.label}” has linked evidence in ${evidenceSection}.`
            : `Knockout requirement “${req.label}” lacks linked evidence.`,
          requirementId: req.id,
          sectionKey: evidenceSection,
          citation: {
            category: req.category,
            citationText: req.citationText,
          },
        });
      } else {
        issues.push({
          checkKey: `req_${req.id}`,
          severity: "warn",
          status: evidenceOk ? "judgment" : "fail",
          issueKind: "judgment",
          message: evidenceOk
            ? `Judgment: review whether evidence for “${req.label}” fully satisfies the factor.`
            : `Judgment: no clear evidence mapped for “${req.label}” — human must address or mark N/A.`,
          requirementId: req.id,
          sectionKey: evidenceSection,
          citation: {
            category: req.category,
            citationText: req.citationText,
          },
        });
      }
    }
  }

  return issues;
}

export function persistComplianceChecks(
  applicationId: string,
  orgId: string,
): ComplianceIssue[] {
  const issues = buildComplianceMatrix(applicationId, orgId);
  db.delete(applicationChecks)
    .where(eq(applicationChecks.applicationId, applicationId))
    .run();
  for (const issue of issues) {
    db.insert(applicationChecks)
      .values({
        id: nanoid(),
        applicationId,
        checkKey: issue.checkKey,
        severity: issue.severity,
        status: issue.status,
        issueKind: issue.issueKind,
        message: issue.message,
        requirementId: issue.requirementId || null,
        sectionKey: issue.sectionKey || null,
        citation: issue.citation ? JSON.stringify(issue.citation) : null,
      })
      .run();
  }
  return issues;
}
