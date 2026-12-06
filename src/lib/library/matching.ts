/**
 * Structured + keyword project/employee matching with explanations.
 * Scores are computed from explicit weighted hits — not invented percentages.
 */

export type MatchHit = { criterion: string; weight: number; detail: string };

export type ProjectMatchInput = {
  id: string;
  name: string;
  ownerClient: string | null;
  locationState: string | null;
  locationCity: string | null;
  typology: string | null;
  ownerType: string | null;
  firmRole: string | null;
  disciplines: string | null;
  scopeSummary: string | null;
  relevanceTags: string | null;
  completionYear: number | null;
  constructionCost?: number | null;
  squareFootage?: number | null;
  completenessScore: number;
  archivedAt: string | null;
  reviewStatus: string | null;
};

export type EmployeeMatchInput = {
  id: string;
  fullName: string;
  title: string | null;
  disciplines: string | null;
  licenses: string | null;
  certifications: string | null;
  resumeSummary: string | null;
  yearsExperience: number | null;
  availability: string | null;
  isActive: boolean;
  archivedAt: string | null;
  reviewStatus: string | null;
};

export type SolicitationMatchContext = {
  title: string;
  agency: string | null;
  location: string | null;
  summary: string | null;
  naics: string[];
  setAside: string | null;
  requirements: Array<{ label: string; detail: string | null; category: string }>;
};

function parseList(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.map(String);
  } catch {
    /* fall through */
  }
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseLicenseRecords(raw: string | null): Array<{ state?: string; type?: string }> {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) {
      return v.filter((x) => x && typeof x === "object") as Array<{
        state?: string;
        type?: string;
      }>;
    }
  } catch {
    /* fall through */
  }
  return [];
}

function haystack(...parts: Array<string | null | undefined>): string {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function stateFromLocation(location: string | null): string | null {
  if (!location) return null;
  const m = location.match(/\b([A-Z]{2})\b/);
  return m?.[1] ?? null;
}

function stripSyntheticLabel(text: string): string {
  return text.replace(/^\[SYNTHETIC DEMO[^\]]*\]\s*/i, "").trim();
}

function formatMoney(n: number | null | undefined): string | null {
  if (n == null || Number.isNaN(n)) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function formatComplexity(p: ProjectMatchInput): string | null {
  const bits = [
    formatMoney(p.constructionCost ?? null),
    p.squareFootage != null
      ? `${p.squareFootage.toLocaleString()} SF`
      : null,
  ].filter(Boolean);
  return bits.length ? bits.join(" · ") : null;
}

function buildProjectExplanation(
  p: ProjectMatchInput,
  hits: MatchHit[],
  score: number,
  completenessFactor: number,
): string {
  if (hits.length === 0) {
    return "No structured keyword hits against solicitation text; not recommended without human review.";
  }

  const reasons = hits
    .filter((h) => h.weight > 0)
    .map((h) => h.detail)
    .join("; ");

  const recordBits: string[] = [];
  if (p.typology) recordBits.push(`facility type ${p.typology}`);
  const disc = parseList(p.disciplines);
  if (disc.length) recordBits.push(`disciplines ${disc.join(", ")}`);
  const complexity = formatComplexity(p);
  if (complexity) recordBits.push(`recorded scale ${complexity}`);
  if (p.ownerClient) recordBits.push(`past performance owner ${p.ownerClient}`);
  if (p.scopeSummary) {
    const scope = stripSyntheticLabel(p.scopeSummary).slice(0, 140);
    if (scope) recordBits.push(`scope “${scope}”`);
  }

  const record =
    recordBits.length > 0
      ? ` Project record: ${recordBits.join("; ")}.`
      : "";

  return `${reasons}.${record} Weighted score ${score} from ${hits.length} criterion hit(s); library completeness ${p.completenessScore}% (factor ${(completenessFactor * 100).toFixed(0)}%).`;
}

function buildEmployeeExplanation(
  e: EmployeeMatchInput,
  hits: MatchHit[],
  score: number,
): string {
  if (hits.length === 0) return "No personnel criteria hits.";

  const reasons = hits
    .filter((h) => h.weight !== 0)
    .map((h) => h.detail)
    .join("; ");

  const recordBits: string[] = [];
  if (e.title) recordBits.push(`title ${e.title}`);
  const disc = parseList(e.disciplines);
  if (disc.length) recordBits.push(`disciplines ${disc.join(", ")}`);
  const licenses = parseLicenseRecords(e.licenses);
  if (licenses.length) {
    recordBits.push(
      `licenses ${licenses
        .map((l) => [l.type, l.state].filter(Boolean).join(" "))
        .join(", ")}`,
    );
  }
  if (e.yearsExperience != null) {
    recordBits.push(`${e.yearsExperience} years experience on record`);
  }
  if (e.resumeSummary) {
    const summary = stripSyntheticLabel(e.resumeSummary).slice(0, 120);
    if (summary) recordBits.push(`profile “${summary}”`);
  }

  const record =
    recordBits.length > 0
      ? ` Personnel record: ${recordBits.join("; ")}.`
      : "";

  return `${reasons}.${record} Weighted score ${score}.`;
}

export function matchProjectsToSolicitation(
  projects: ProjectMatchInput[],
  ctx: SolicitationMatchContext,
): Array<{
  projectId: string;
  score: number;
  explanation: string;
  hits: MatchHit[];
}> {
  const oppState = stateFromLocation(ctx.location);
  const reqText = haystack(
    ctx.title,
    ctx.agency,
    ctx.summary,
    ...ctx.requirements.map((r) => `${r.label} ${r.detail || ""}`),
  );

  const results = projects
    .filter((p) => !p.archivedAt)
    .map((p) => {
      const hits: MatchHit[] = [];
      const disc = parseList(p.disciplines);
      const tags = parseList(p.relevanceTags);

      for (const d of disc) {
        if (reqText.includes(d.toLowerCase())) {
          hits.push({
            criterion: "discipline",
            weight: 18,
            detail: `Discipline “${d}” appears in solicitation text`,
          });
        }
      }

      if (oppState && p.locationState?.toUpperCase() === oppState) {
        hits.push({
          criterion: "geography",
          weight: 14,
          detail: `Project state ${p.locationState} matches opportunity location`,
        });
      }

      if (p.typology && reqText.includes(p.typology.toLowerCase())) {
        hits.push({
          criterion: "typology",
          weight: 16,
          detail: `Facility type “${p.typology}” found in solicitation`,
        });
      }

      if (
        p.ownerType === "federal" &&
        /gsa|va|usace|federal|department of|nist|navfac|army|air force/i.test(
          reqText,
        )
      ) {
        hits.push({
          criterion: "owner_type",
          weight: 12,
          detail:
            "Federal past performance aligns with federal solicitation language",
        });
      }

      if (p.ownerClient) {
        const stop = new Set([
          "dept",
          "department",
          "of",
          "the",
          "and",
          "for",
          "city",
          "county",
          "state",
          "services",
          "public",
          "system",
          "college",
          "community",
        ]);
        const clientTokens = haystack(p.ownerClient)
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length > 4 && !stop.has(w));
        const matchedClient = clientTokens.filter((w) => reqText.includes(w));
        if (matchedClient.length > 0) {
          hits.push({
            criterion: "past_performance",
            weight: 14,
            detail: `Past performance client “${p.ownerClient}” overlaps solicitation agency/owner language (${matchedClient.slice(0, 3).join(", ")})`,
          });
        }
      }

      if (
        p.firmRole === "prime" &&
        /prime|a\/e services|architect-engineer|brooks act|sf\s*330/i.test(
          reqText,
        )
      ) {
        hits.push({
          criterion: "firm_role",
          weight: 8,
          detail: "Prime role matches A/E services framing",
        });
      }

      for (const tag of tags) {
        if (reqText.includes(tag.toLowerCase())) {
          hits.push({
            criterion: "tag",
            weight: 6,
            detail: `Relevance tag “${tag}” hit`,
          });
        }
      }

      if (p.scopeSummary) {
        const scope = stripSyntheticLabel(p.scopeSummary).toLowerCase();
        const scopeTokens = scope
          .split(/[^a-z0-9/+-]+/)
          .filter((t) => t.length >= 5)
          .slice(0, 12);
        const matched = scopeTokens.filter((t) => reqText.includes(t));
        if (matched.length >= 2) {
          hits.push({
            criterion: "scope",
            weight: 10,
            detail: `Scope keywords from project record appear in solicitation (${matched.slice(0, 4).join(", ")})`,
          });
        }
      }

      if (p.completionYear && p.completionYear >= new Date().getFullYear() - 10) {
        hits.push({
          criterion: "recency",
          weight: 8,
          detail: `Completed ${p.completionYear} (within 10-year window heuristic)`,
        });
      }

      // Completeness dampener — incomplete refs cannot score as if complete
      const completenessFactor = Math.min(
        1,
        Math.max(0.4, p.completenessScore / 100),
      );
      const raw = hits.reduce((s, h) => s + h.weight, 0);
      const score = Math.round(Math.min(100, raw) * completenessFactor);

      const explanation = buildProjectExplanation(
        p,
        hits,
        score,
        completenessFactor,
      );

      return { projectId: p.id, score, explanation, hits };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  return results;
}

export function matchEmployeesToSolicitation(
  employees: EmployeeMatchInput[],
  ctx: SolicitationMatchContext,
): Array<{
  employeeId: string;
  score: number;
  explanation: string;
  hits: MatchHit[];
}> {
  const reqText = haystack(
    ctx.title,
    ctx.summary,
    ...ctx.requirements.map((r) => `${r.label} ${r.detail || ""}`),
  );

  return employees
    .filter((e) => e.isActive && !e.archivedAt)
    .map((e) => {
      const hits: MatchHit[] = [];
      const disc = parseList(e.disciplines);
      const licenses = parseLicenseRecords(e.licenses);

      for (const d of disc) {
        if (reqText.includes(d.toLowerCase())) {
          hits.push({
            criterion: "discipline",
            weight: 20,
            detail: `Discipline “${d}” matches solicitation language`,
          });
        }
      }

      if (e.title && reqText.includes(e.title.toLowerCase().split(" ")[0]!)) {
        hits.push({
          criterion: "title",
          weight: 10,
          detail: `Title “${e.title}” overlaps solicitation personnel language`,
        });
      }

      if (
        /license|registered|pe\b|ra\b|architect|engineer/i.test(reqText) &&
        licenses.length > 0
      ) {
        const label = licenses
          .map((l) => [l.type, l.state].filter(Boolean).join(" "))
          .join(", ");
        hits.push({
          criterion: "license",
          weight: 18,
          detail: `Solicitation mentions licensure; personnel record lists ${label}`,
        });
      } else if (
        /license|registered|pe\b|ra\b|architect|engineer/i.test(reqText) &&
        e.licenses
      ) {
        hits.push({
          criterion: "license",
          weight: 18,
          detail:
            "Solicitation mentions licensure; employee has license records",
        });
      }

      if (e.yearsExperience != null && e.yearsExperience >= 10) {
        hits.push({
          criterion: "experience",
          weight: 10,
          detail: `${e.yearsExperience} years experience on personnel record`,
        });
      }

      if (e.resumeSummary) {
        const summary = stripSyntheticLabel(e.resumeSummary).toLowerCase();
        const tokens = summary
          .split(/[^a-z0-9/+-]+/)
          .filter((t) => t.length >= 5)
          .slice(0, 10);
        const matched = tokens.filter((t) => reqText.includes(t));
        if (matched.length >= 2) {
          hits.push({
            criterion: "profile",
            weight: 8,
            detail: `Resume/profile keywords overlap solicitation (${matched.slice(0, 3).join(", ")})`,
          });
        }
      }

      if (e.availability === "unavailable") {
        hits.push({
          criterion: "availability",
          weight: -25,
          detail: "Marked unavailable — score reduced",
        });
      }

      if (e.reviewStatus === "needs_review") {
        hits.push({
          criterion: "review",
          weight: -5,
          detail: "Profile needs review — slight penalty until verified",
        });
      }

      const score = Math.max(
        0,
        Math.min(
          100,
          hits.reduce((s, h) => s + h.weight, 0),
        ),
      );
      const explanation = buildEmployeeExplanation(e, hits, score);

      return { employeeId: e.id, score, explanation, hits };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
}
