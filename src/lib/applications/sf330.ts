/**
 * GSA Standard Form 330 (REV. 7/2021) — Architect-Engineer Qualifications.
 * Spec: https://www.gsa.gov/system/files/2026-10/SF330-21b.pdf
 * Never invent signatures, licenses, or project qualifications.
 */

export type Sf330SectionDef = {
  key: string;
  title: string;
  part: "I" | "II";
  description: string;
  /** Official SF 330 block references for customer-facing labels */
  gsaBlocks: string;
  expectedFields: string[];
};

export const SF330_SECTIONS: Sf330SectionDef[] = [
  {
    key: "sf330_a",
    title: "Part I — Section A: Contract Information",
    part: "I",
    description: "Title and location, public notice date, and solicitation/project number.",
    gsaBlocks: "Blocks 1–3",
    expectedFields: [
      "titleAndLocation",
      "publicNoticeDate",
      "solicitationNumber",
      "agency",
      "projectTitle",
      "location",
    ],
  },
  {
    key: "sf330_b",
    title: "Part I — Section B: Architect-Engineer Point of Contact",
    part: "I",
    description: "Prime / JV contact the agency may reach for additional information.",
    gsaBlocks: "Blocks 4–8",
    expectedFields: ["contactName", "title", "firmName", "phone", "email"],
  },
  {
    key: "sf330_c",
    title: "Part I — Section C: Proposed Team",
    part: "I",
    description: "Prime and associated firms / subconsultants with roles on this contract.",
    gsaBlocks: "Blocks 9–11",
    expectedFields: ["primeFirm", "partners"],
  },
  {
    key: "sf330_d",
    title: "Part I — Section D: Organizational Chart of Proposed Team",
    part: "I",
    description: "Names and roles of key personnel and the firm they are associated with.",
    gsaBlocks: "Attachment after Section C",
    expectedFields: ["roles", "chart"],
  },
  {
    key: "sf330_e",
    title: "Part I — Section E: Resumes of Key Personnel",
    part: "I",
    description: "One resume per key person proposed for this contract (verified library only).",
    gsaBlocks: "Blocks 12–19",
    expectedFields: ["personnel"],
  },
  {
    key: "sf330_f",
    title: "Part I — Section F: Example Projects",
    part: "I",
    description: "Example projects that best illustrate the proposed team's qualifications.",
    gsaBlocks: "Blocks 20–25",
    expectedFields: ["projects"],
  },
  {
    key: "sf330_g",
    title: "Part I — Section G: Key Personnel Participation in Example Projects",
    part: "I",
    description: "Matrix of Section E personnel vs Section F projects (verified links only).",
    gsaBlocks: "Blocks 26–29",
    expectedFields: ["matrix", "projectKeys"],
  },
  {
    key: "sf330_h",
    title: "Part I — Section H: Additional Information",
    part: "I",
    description: "Agency-requested information and evaluation-factor responses.",
    gsaBlocks: "Block 30",
    expectedFields: ["narrative"],
  },
  {
    key: "sf330_i",
    title: "Part I — Section I: Authorized Representative",
    part: "I",
    description: "Name and title of authorized representative. Signature left blank for human wet/digital sign.",
    gsaBlocks: "Blocks 31–33",
    expectedFields: ["representativeName", "representativeTitle"],
  },
  {
    key: "sf330_part2",
    title: "Part II — General Qualifications",
    part: "II",
    description:
      "Firm identity, ownership, POC, disciplines, experience profile, and revenue indexes. Signature blank.",
    gsaBlocks: "Part II Blocks 1–12",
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
  { key: "review_part1", label: "Review Part I sections A–I", done: false, required: true },
  { key: "review_part2", label: "Review Part II firm qualifications", done: false, required: true },
  { key: "compliance_pass", label: "Resolve blocking compliance issues", done: false, required: true },
  { key: "human_approve", label: "Human approval before finalize", done: false, required: true },
  { key: "export_package", label: "Export versioned package (PDF/ZIP)", done: false, required: false },
];

/** Default GSA instruction: present ten projects unless the agency specifies otherwise. */
export const SF330_DEFAULT_PROJECT_LIMIT = 10;

/**
 * Detect solicitation-specific project count limits from notice text.
 * Returns null when no explicit limit is found (use default 10).
 */
export function detectSf330ProjectLimit(
  text: string | null | undefined,
): number | null {
  if (!text?.trim()) return null;
  const patterns = [
    /(?:present|submit|include|provide)\s+(?:no more than\s+)?(\d{1,2})\s+example\s+projects?/i,
    /(?:limit(?:ed)?\s+to|maximum\s+of|not\s+to\s+exceed)\s+(\d{1,2})\s+projects?/i,
    /section\s+f[^\n.]{0,40}?(\d{1,2})\s+projects?/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 20) return n;
    }
  }
  return null;
}

export function emptySectionContent(key: string): Record<string, unknown> {
  switch (key) {
    case "sf330_a":
      return {
        titleAndLocation: "",
        publicNoticeDate: "",
        solicitationNumber: "",
        agency: "",
        projectTitle: "",
        location: "",
        noticeType: "",
        dueAt: "",
        projectLimit: SF330_DEFAULT_PROJECT_LIMIT,
        projectLimitSource: "gsa_default",
        isSyntheticOpportunity: false,
      };
    case "sf330_b":
      return {
        contactName: "",
        title: "",
        firmName: "",
        phone: "",
        fax: "",
        email: "",
        office: "",
      };
    case "sf330_c":
      return {
        primeFirm: "",
        uei: "",
        cageCode: "",
        address: "",
        roleInContract: "Prime",
        partners: [] as unknown[],
      };
    case "sf330_d":
      return {
        roles: [] as unknown[],
        chart: { nodes: [] as unknown[], edges: [] as unknown[] },
        note: "Organizational chart draft — confirm reporting lines before submit.",
      };
    case "sf330_e":
      return { personnel: [] as unknown[] };
    case "sf330_f":
      return {
        projects: [] as unknown[],
        projectLimit: SF330_DEFAULT_PROJECT_LIMIT,
        projectLimitNote: "",
      };
    case "sf330_g":
      return {
        matrix: [] as unknown[],
        projectKeys: [] as unknown[],
        grid: [] as unknown[],
        note: "",
      };
    case "sf330_h":
      return {
        narrative: "",
        aiDraft: "",
        aiDraftAt: null,
        aiModel: null,
        disclaimer:
          "Section H narrative must be reviewed by a human. Bidora does not invent qualifications or paste unsigned certifications.",
      };
    case "sf330_i":
      return {
        representativeName: "",
        representativeTitle: "",
        signatureDate: "",
        signed: false,
        signatureNote:
          "Signature intentionally blank — Bidora never fabricates signatures. An authorized human must sign outside Bidora or after explicit approval.",
      };
    case "sf330_part2":
      return {
        solicitationNumber: "",
        legalName: "",
        brandName: "",
        uei: "",
        cageCode: "",
        yearEstablished: null,
        legalEntityType: "",
        smallBusinessStatus: "",
        employeeCountBand: "",
        disciplines: [] as string[],
        offices: [] as unknown[],
        samStatus: "",
        samExpiration: "",
        contactName: "",
        contactTitle: "",
        contactPhone: "",
        contactEmail: "",
        formerFirmNames: [] as unknown[],
        experienceProfile: [] as unknown[],
        revenueIndexes: {
          federal: "",
          nonFederal: "",
          total: "",
        },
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
  if (
    /\b(commodity|supply|construction only|invitation for bid)\b/.test(blob) &&
    !/\barchitect|engineer|design services\b/.test(blob)
  ) {
    return false;
  }
  return /\b(design services|engineering services|professional services)\b/.test(
    blob,
  );
}

export type FieldPresence = "present" | "missing" | "unverified" | "not_applicable";

export function fieldPresence(
  value: unknown,
  opts?: { verified?: boolean; notApplicable?: boolean },
): FieldPresence {
  if (opts?.notApplicable) return "not_applicable";
  const empty =
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0);
  if (empty) return "missing";
  if (opts?.verified === false) return "unverified";
  return "present";
}
