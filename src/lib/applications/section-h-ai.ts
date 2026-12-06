/**
 * AI-assisted Section H drafting from verified firm data + solicitation criteria.
 * Never invents licenses, wins, scores, or signatures. Output is a draft for human review.
 */

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  applicationEmployees,
  applicationProjects,
  applications,
  employees,
  opportunities,
  opportunityRequirements,
  orgs,
  projects,
} from "@/lib/db/schema";
import { openaiConfigured } from "@/lib/auth/config";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function draftSectionHNarrative(opts: {
  applicationId: string;
  orgId: string;
}): Promise<{
  ok: boolean;
  narrative?: string;
  model?: string | null;
  error?: string;
  usedVerifiedFacts: string[];
}> {
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, opts.applicationId),
        eq(applications.orgId, opts.orgId),
      ),
    )
    .get();
  if (!app) return { ok: false, error: "Application not found.", usedVerifiedFacts: [] };

  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  if (!org) return { ok: false, error: "Org not found.", usedVerifiedFacts: [] };

  const opp = app.opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(eq(opportunities.id, app.opportunityId))
        .get()
    : null;

  const selectedProjects = db
    .select({ project: projects })
    .from(applicationProjects)
    .innerJoin(projects, eq(applicationProjects.projectId, projects.id))
    .where(eq(applicationProjects.applicationId, opts.applicationId))
    .all()
    .map((r) => r.project)
    .filter((p) => p.reviewStatus === "verified");

  const selectedPeople = db
    .select({ employee: employees })
    .from(applicationEmployees)
    .innerJoin(employees, eq(applicationEmployees.employeeId, employees.id))
    .where(eq(applicationEmployees.applicationId, opts.applicationId))
    .all()
    .map((r) => r.employee)
    .filter((e) => e.reviewStatus === "verified");

  const requirements = app.opportunityId
    ? db
        .select()
        .from(opportunityRequirements)
        .where(eq(opportunityRequirements.opportunityId, app.opportunityId))
        .all()
    : [];

  const evaluationCriteria = requirements
    .filter((r) =>
      /evaluation|criteria|factor|past performance|personnel|approach/i.test(
        `${r.category} ${r.label}`,
      ),
    )
    .slice(0, 12);

  const usedVerifiedFacts: string[] = [];
  if (org.name) usedVerifiedFacts.push(`Firm: ${org.name}`);
  if (org.uei) usedVerifiedFacts.push(`UEI on file: ${org.uei}`);
  for (const p of selectedProjects.slice(0, 5)) {
    usedVerifiedFacts.push(
      `Project: ${p.name}${p.ownerClient ? ` (${p.ownerClient})` : ""}${
        p.completionYear ? `, ${p.completionYear}` : ""
      }`,
    );
  }
  for (const e of selectedPeople.slice(0, 5)) {
    const licenses = parseJson<Array<{ type?: string; state?: string }>>(
      e.licenses,
      [],
    );
    const lic =
      licenses.length > 0
        ? licenses
            .map((l) => [l.type, l.state].filter(Boolean).join(" "))
            .join("; ")
        : "no licenses on file";
    usedVerifiedFacts.push(
      `Personnel: ${e.fullName}${e.title ? ` — ${e.title}` : ""} (${lic})`,
    );
  }
  for (const r of evaluationCriteria.slice(0, 8)) {
    usedVerifiedFacts.push(`Criterion: ${r.label}`);
  }

  if (!openaiConfigured()) {
    const fallback = buildHeuristicDraft({
      orgName: org.brandDisplayName || org.name,
      oppTitle: opp?.title || app.title,
      agency: opp?.agency || "",
      facts: usedVerifiedFacts,
      criteria: evaluationCriteria.map((r) => r.label),
      isSynthetic: Boolean(opp?.isSynthetic || org.isDemo),
    });
    return {
      ok: true,
      narrative: fallback,
      model: "heuristic",
      usedVerifiedFacts,
    };
  }

  const key = process.env.OPENAI_API_KEY!.trim();
  const system =
    "You draft SF 330 Part I Section H (Additional Information) for US federal A/E qualifications. " +
    "Use ONLY the verified facts provided. Address evaluation criteria when listed. " +
    "Never invent licenses, registrations, project outcomes, awards, win rates, staff counts, or signatures. " +
    "If a fact is missing, say the firm should confirm it — do not fill gaps. " +
    "Write clear professional prose suitable for agency review. Mark the draft as requiring human review. " +
    "Return plain text only (no markdown fences).";

  const userPayload = {
    solicitation: {
      title: opp?.title || app.title,
      agency: opp?.agency,
      summary: opp?.summary?.slice(0, 1200),
      isSynthetic: opp?.isSynthetic ?? false,
    },
    verifiedFacts: usedVerifiedFacts,
    evaluationCriteria: evaluationCriteria.map((r) => ({
      label: r.label,
      detail: r.detail,
      category: r.category,
    })),
    instruction:
      "Draft Section H that maps verified past performance and key personnel to the solicitation criteria without fabricating anything.",
  };

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        messages: [
          { role: "system", content: system },
          { role: "user", content: JSON.stringify(userPayload) },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        ok: false,
        error: `OpenAI HTTP ${res.status}: ${body.slice(0, 160)}`,
        usedVerifiedFacts,
      };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };
    const narrative = String(data.choices?.[0]?.message?.content || "").trim();
    if (!narrative) {
      return { ok: false, error: "Empty AI draft.", usedVerifiedFacts };
    }
    const stamped = `${narrative}\n\n—\n[AI DRAFT — human review required. Based only on verified library/profile facts listed in Bidora. Qualifications and signatures were not invented.]`;
    return {
      ok: true,
      narrative: stamped,
      model: data.model || "gpt-4o-mini",
      usedVerifiedFacts,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "AI draft failed",
      usedVerifiedFacts,
    };
  }
}

function buildHeuristicDraft(input: {
  orgName: string;
  oppTitle: string;
  agency: string;
  facts: string[];
  criteria: string[];
  isSynthetic: boolean;
}): string {
  const lines: string[] = [];
  if (input.isSynthetic) {
    lines.push("[SYNTHETIC DEMO DATA — illustrative only]");
    lines.push("");
  }
  lines.push(
    `${input.orgName} submits these additional remarks for ${input.oppTitle}${
      input.agency ? ` (${input.agency})` : ""
    }.`,
  );
  lines.push("");
  if (input.criteria.length) {
    lines.push("Evaluation factors addressed with verified evidence on file:");
    for (const c of input.criteria) lines.push(`• ${c}`);
    lines.push("");
  }
  lines.push("Verified facts used for this draft:");
  for (const f of input.facts.slice(0, 12)) lines.push(`• ${f}`);
  lines.push("");
  lines.push(
    "No licenses, awards, or performance claims beyond the verified library entries above are asserted. A human must review and complete Section H before submission.",
  );
  lines.push("");
  lines.push(
    "[HEURISTIC DRAFT — human review required. OPENAI_API_KEY not used or unavailable.]",
  );
  return lines.join("\n");
}
