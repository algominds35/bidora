/** Deterministic SF 330–oriented completeness scoring (0–100). No invented %. */

export type ProjectCompletenessInput = {
  name?: string | null;
  ownerClient?: string | null;
  clientContact?: string | null;
  locationCity?: string | null;
  locationState?: string | null;
  completionYear?: number | null;
  constructionCost?: number | null;
  firmFee?: number | null;
  firmRole?: string | null;
  typology?: string | null;
  ownerType?: string | null;
  disciplines?: string | null;
  scopeSummary?: string | null;
  relevanceTags?: string | null;
  sf330ProfileCode?: string | null;
  squareFootage?: number | null;
};

const PROJECT_FIELDS: Array<{
  key: keyof ProjectCompletenessInput;
  weight: number;
  label: string;
}> = [
  { key: "name", weight: 8, label: "Project name" },
  { key: "ownerClient", weight: 10, label: "Owner / client" },
  { key: "clientContact", weight: 6, label: "Client contact" },
  { key: "locationCity", weight: 5, label: "City" },
  { key: "locationState", weight: 5, label: "State" },
  { key: "completionYear", weight: 8, label: "Completion year" },
  { key: "constructionCost", weight: 8, label: "Construction cost" },
  { key: "firmFee", weight: 6, label: "Firm fee" },
  { key: "firmRole", weight: 8, label: "Firm role" },
  { key: "typology", weight: 7, label: "Typology" },
  { key: "ownerType", weight: 5, label: "Owner type" },
  { key: "disciplines", weight: 8, label: "Disciplines" },
  { key: "scopeSummary", weight: 10, label: "Scope summary" },
  { key: "relevanceTags", weight: 4, label: "Relevance tags" },
  { key: "sf330ProfileCode", weight: 4, label: "SF 330 profile code" },
  { key: "squareFootage", weight: 3, label: "Square footage" },
];

function filled(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "number") return !Number.isNaN(value);
  if (typeof value === "string") {
    const t = value.trim();
    if (!t || t === "[]" || t === "{}") return false;
    return true;
  }
  return true;
}

export function scoreProjectCompleteness(input: ProjectCompletenessInput): {
  score: number;
  missing: string[];
  present: string[];
} {
  const total = PROJECT_FIELDS.reduce((s, f) => s + f.weight, 0);
  let earned = 0;
  const missing: string[] = [];
  const present: string[] = [];
  for (const f of PROJECT_FIELDS) {
    if (filled(input[f.key])) {
      earned += f.weight;
      present.push(f.label);
    } else {
      missing.push(f.label);
    }
  }
  return {
    score: Math.round((earned / total) * 100),
    missing,
    present,
  };
}

export type EmployeeCompletenessInput = {
  fullName?: string | null;
  title?: string | null;
  yearsExperience?: number | null;
  yearsWithFirm?: number | null;
  licenses?: string | null;
  certifications?: string | null;
  disciplines?: string | null;
  resumeSummary?: string | null;
  education?: string | null;
  employmentHistory?: string | null;
  availability?: string | null;
};

const EMPLOYEE_FIELDS: Array<{
  key: keyof EmployeeCompletenessInput;
  weight: number;
  label: string;
}> = [
  { key: "fullName", weight: 12, label: "Full name" },
  { key: "title", weight: 10, label: "Title" },
  { key: "yearsExperience", weight: 10, label: "Years experience" },
  { key: "yearsWithFirm", weight: 8, label: "Years with firm" },
  { key: "licenses", weight: 14, label: "Licenses" },
  { key: "certifications", weight: 10, label: "Certifications" },
  { key: "disciplines", weight: 10, label: "Disciplines" },
  { key: "resumeSummary", weight: 12, label: "Resume summary" },
  { key: "education", weight: 6, label: "Education" },
  { key: "employmentHistory", weight: 5, label: "Employment history" },
  { key: "availability", weight: 3, label: "Availability" },
];

export function scoreEmployeeCompleteness(input: EmployeeCompletenessInput): {
  score: number;
  missing: string[];
} {
  const total = EMPLOYEE_FIELDS.reduce((s, f) => s + f.weight, 0);
  let earned = 0;
  const missing: string[] = [];
  for (const f of EMPLOYEE_FIELDS) {
    if (filled(input[f.key])) earned += f.weight;
    else missing.push(f.label);
  }
  return { score: Math.round((earned / total) * 100), missing };
}
