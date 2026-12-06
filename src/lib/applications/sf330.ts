/**
 * GSA Standard Form 330 — Architect-Engineer Qualifications structure.
 * Part I (Contract-specific) and Part II (General qualifications).
 * Never invent signatures, licenses, or project qualifications.
 */

export type Sf330SectionDef = {
  key: string;
  title: string;
  part: "I" | "II";
  description: string;
  /** Fields expected for completeness highlighting */
  expectedFields: string[];
};

export const SF330_SECTIONS: Sf330SectionDef[] = [
  {
    key: "sf330_a",
    title: "Part I — Section A: Contract Information",
    part: "I",
    description: "Agency, solicitation, project title, and contract type.",
    expectedFields: ["agency", "solicitationNumber", "projectTitle", "location"],
  },
  {
    key: "sf330_b",
    title: "Part I — Section B: Architect-Engineer Point of Contact",
    part: "I",
    description: "Firm POC for this solicitation (from verified profile when available).",
    expectedFields: ["contactName", "title", "email", "phone"],
  },
  {
    key: "sf330_c",
    title: "Part I — Section C: Proposed Team",
    part: "I",
    description: "Prime and associated firms / subconsultants.",
    expectedFields: ["primeFirm", "partners"],
  },
  {
    key: "sf330_d",
    title: "Part I — Section D: Organizational Chart of Proposed Team",
    part: "I",
    description: "Roles and reporting relationships for the proposed team.",
    expectedFields: ["roles"],
  },
  {
    key: "sf330_e",
    title: "Part I — Section E: Resumes of Key Personnel",
    part: "I",
    description: "Selected employees only — verified library data; gaps marked missing.",
    expectedFields: ["personnel"],
  },
  {
    key: "sf330_f",
    title: "Part I — Section F: Example Projects",
    part: "I",
    description: "Selected project references from verified library (max 10 typical).",
    expectedFields: ["projects"],
  },
  {
    key: "sf330_g",
    title: "Part I — Section G: Key Personnel Participation in Example Projects",
    part: "I",
    description: "Matrix of key personnel vs example projects from library links.",
    expectedFields: ["matrix"],
  },
  {
    key: "sf330_h",
    title: "Part I — Section H: Additional Information",
    part: "I",
    description: "Narrative / evaluation-factor responses. Human-authored; not auto-signed.",
    expectedFields: ["narrative"],
  },
  {
    key: "sf330_part2",
    title: "Part II — General Qualifications",
    part: "II",
    description:
      "Firm identity, offices, disciplines, and average personnel. Signature block left blank for human wet/digital sign.",
    expectedFields: [
      "legalName",
      "uei",
      "yearEstablished",
      "disciplines",
      "employeeCountBand",
    ],
  },
];

export type ChecklistItem = {
  key: string;
  label: string;
  done: boolean;
  required: boolean;
};

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { key: "select_projects", label: "Select example projects (Section F)", done: false, required: true },
  { key: "select_personnel", label: "Select key personnel (Section E)", done: false, required: true },
  { key: "review_part1", label: "Review Part I sections A–H", done: false, required: true },
  { key: "review_part2", label: "Review Part II firm qualifications", done: false, required: true },
  { key: "compliance_pass", label: "Resolve blocking compliance issues", done: false, required: true },
  { key: "human_approve", label: "Human approval before finalize", done: false, required: true },
  { key: "export_package", label: "Export versioned package (PDF/ZIP)", done: false, required: false },
];

export function emptySectionContent(key: string): Record<string, unknown> {
  switch (key) {
    case "sf330_a":
      return {
        agency: "",
        solicitationNumber: "",
        projectTitle: "",
        location: "",
        noticeType: "",
        dueAt: "",
      };
    case "sf330_b":
      return { contactName: "", title: "", email: "", phone: "", office: "" };
    case "sf330_c":
      return { primeFirm: "", partners: [] as unknown[] };
    case "sf330_d":
      return { roles: [] as unknown[], note: "Organizational chart draft — confirm roles before submit." };
    case "sf330_e":
      return { personnel: [] as unknown[] };
    case "sf330_f":
      return { projects: [] as unknown[] };
    case "sf330_g":
      return { matrix: [] as unknown[] };
    case "sf330_h":
      return {
        narrative: "",
        disclaimer:
          "Section H narrative is human-authored. Bidora does not invent qualifications or paste unsigned certifications.",
      };
    case "sf330_part2":
      return {
        legalName: "",
        uei: "",
        cageCode: "",
        yearEstablished: null,
        legalEntityType: "",
        employeeCountBand: "",
        disciplines: [] as string[],
        offices: [] as unknown[],
        samStatus: "",
        signature: {
          signed: false,
          signerName: "",
          signerTitle: "",
          signedAt: null,
          note: "Signature intentionally blank — human must sign outside Bidora or after explicit approval workflow.",
        },
      };
    default:
      return {};
  }
}

/** SF 330 packages apply to A/E qualifications / Brooks Act pursuits — not every notice. */
export function isSf330Applicable(input: {
  title?: string | null;
  summary?: string | null;
  noticeType?: string | null;
  psc?: string | null;
}): boolean {
  const blob = [input.title, input.summary, input.noticeType, input.psc]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (!blob.trim()) return false;
  if (/\bsf[\s-]?330\b/.test(blob)) return true;
  if (/brooks\s*act|qualifications[\s-]?based|qbs\b/.test(blob)) return true;
  if (/\ba\/e\b|architect(?:ure|ural)?(?:\s|&|\/|\band\b)+\s*engineer/.test(blob))
    return true;
  if (/\b(c1[0-9]{2}|architect-engineer|a-e services)\b/.test(blob)) return true;
  // Explicit non-A/E product/supply notices
  if (/\b(commodity|supply|construction only|invitation for bid)\b/.test(blob) &&
      !/\barchitect|engineer|design services\b/.test(blob)) {
    return false;
  }
  return /\b(design services|engineering services|professional services)\b/.test(
    blob,
  );
}
