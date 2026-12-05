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

function haystack(...parts: Array<string | null | undefined>): string {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function stateFromLocation(location: string | null): string | null {
  if (!location) return null;
  const m = location.match(/\b([A-Z]{2})\b/);
  return m?.[1] ?? null;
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
          detail: `Typology “${p.typology}” found in solicitation`,
        });
      }

      if (p.ownerType === "federal" && /gsa|va|usace|federal|department of/i.test(reqText)) {
        hits.push({
          criterion: "owner_type",
          weight: 12,
          detail: "Federal past performance aligns with federal solicitation language",
        });
      }

      if (p.firmRole === "prime" && /prime|a\/e services|architect-engineer/i.test(reqText)) {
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

      if (p.completionYear && p.completionYear >= new Date().getFullYear() - 10) {
        hits.push({
          criterion: "recency",
          weight: 8,
          detail: `Completed ${p.completionYear} (within 10-year window heuristic)`,
        });
      }

      // Completeness dampener — incomplete refs cannot score as if complete
      const completenessFactor = Math.min(1, Math.max(0.4, p.completenessScore / 100));
      const raw = hits.reduce((s, h) => s + h.weight, 0);
      const score = Math.round(Math.min(100, raw) * completenessFactor);

      const explanation =
        hits.length === 0
          ? "No structured keyword hits against solicitation text; not recommended without human review."
          : `Score ${score} from ${hits.length} criterion hit(s); completeness factor ${(completenessFactor * 100).toFixed(0)}% (library completeness ${p.completenessScore}).`;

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

      if (/license|registered|pe\b|ra\b|architect|engineer/i.test(reqText) && e.licenses) {
        hits.push({
          criterion: "license",
          weight: 18,
          detail: "Solicitation mentions licensure; employee has license records",
        });
      }

      if (e.yearsExperience != null && e.yearsExperience >= 10) {
        hits.push({
          criterion: "experience",
          weight: 10,
          detail: `${e.yearsExperience} years experience (seniority heuristic)`,
        });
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

      const score = Math.max(0, Math.min(100, hits.reduce((s, h) => s + h.weight, 0)));
      const explanation =
        hits.length === 0
          ? "No personnel criteria hits."
          : `Score ${score} from weighted hits: ${hits.map((h) => h.criterion).join(", ")}.`;

      return { employeeId: e.id, score, explanation, hits };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
}
