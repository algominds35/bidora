/**
 * Pursuit / pre-screen brief — grounded in extracted requirements + firm signals.
 * No invented win probabilities; scores only when matching inputs are provided.
 */

import type { EligibilityCriterion } from "@/lib/library/eligibility";
import type { ExtractedRequirement } from "./extract";

export type BriefSection = {
  key: string;
  title: string;
  items: Array<{
    label: string;
    detail: string;
    citation?: string | null;
    severity?: "info" | "warn" | "block";
  }>;
};

export type PursuitBriefInput = {
  title: string;
  agency: string | null;
  location: string | null;
  dueAt: string | null;
  setAside: string | null;
  summary: string | null;
  extractionMode: "heuristic" | "ai_pending" | "ai" | "seed";
  requirements: Array<
    Pick<
      ExtractedRequirement,
      "category" | "label" | "detail" | "isKnockout" | "citationText"
    > & { confidence?: number }
  >;
  eligibility?: {
    canRecommendGo: boolean;
    summary: string;
    mandatoryFailures: EligibilityCriterion[];
    criteria: EligibilityCriterion[];
  } | null;
  projectMatchTop?: Array<{ name: string; score: number; explanation: string }>;
  employeeMatchTop?: Array<{ name: string; score: number; explanation: string }>;
  risks?: string[];
};

export type PursuitBrief = {
  generatedAt: string;
  headline: string;
  modeNote: string;
  knockoutCount: number;
  evaluationFactorCount: number;
  sections: BriefSection[];
  recommendedNext: string[];
};

function modeNote(mode: PursuitBriefInput["extractionMode"]): string {
  switch (mode) {
    case "heuristic":
      return "Requirements from offline heuristic extraction — verify against source documents before Go/No-Go.";
    case "ai_pending":
      return "AI keys are present but live extraction adapter is not fully wired; brief uses heuristic/seed requirements.";
    case "ai":
      return "Requirements include AI-assisted extraction with citations — still verify originals.";
    case "seed":
      return "Demo/seed requirements for offline testing — labeled synthetic, not live SAM.gov text.";
    default:
      return "Verify all items against original solicitation packages.";
  }
}

export function buildPursuitBrief(input: PursuitBriefInput): PursuitBrief {
  const kos = input.requirements.filter((r) => r.isKnockout);
  const evals = input.requirements.filter(
    (r) => r.category === "evaluation" || /evaluat|factor|criteria/i.test(r.label),
  );
  const past = input.requirements.filter(
    (r) => r.category === "past_performance" || /past performance|reference/i.test(r.label),
  );
  const personnel = input.requirements.filter(
    (r) => r.category === "personnel" || /personnel|resume|architect|engineer/i.test(r.label),
  );
  const submission = input.requirements.filter(
    (r) => r.category === "submission" || /submit|due|page limit|sf\s*330/i.test(r.label),
  );

  const sections: BriefSection[] = [
    {
      key: "snapshot",
      title: "Opportunity snapshot",
      items: [
        { label: "Title", detail: input.title },
        { label: "Agency", detail: input.agency || "—" },
        { label: "Location", detail: input.location || "—" },
        {
          label: "Due",
          detail: input.dueAt
            ? new Date(input.dueAt).toLocaleString("en-US", {
                timeZone: "Europe/Paris",
              })
            : "—",
        },
        { label: "Set-aside", detail: input.setAside || "Unrestricted / not stated" },
        {
          label: "Summary",
          detail: input.summary || "No summary on file.",
          severity: "info",
        },
      ],
    },
    {
      key: "knockouts",
      title: "Minimum / knockout factors",
      items:
        kos.length === 0
          ? [
              {
                label: "None extracted yet",
                detail:
                  "Upload and parse a solicitation package, or use seeded demo requirements.",
                severity: "warn",
              },
            ]
          : kos.map((r) => ({
              label: r.label,
              detail: r.detail,
              citation: r.citationText,
              severity: "block" as const,
            })),
    },
    {
      key: "evaluation",
      title: "Evaluation factors",
      items:
        evals.length === 0
          ? [
              {
                label: "None extracted yet",
                detail: "Look for SF 330 / QBS scoring language in source docs.",
                severity: "info",
              },
            ]
          : evals.map((r) => ({
              label: r.label,
              detail: r.detail,
              citation: r.citationText,
            })),
    },
    {
      key: "past_performance",
      title: "Past performance / references",
      items:
        past.length === 0
          ? [{ label: "Not extracted", detail: "No past-performance lines detected.", severity: "info" }]
          : past.map((r) => ({
              label: r.label,
              detail: r.detail,
              citation: r.citationText,
            })),
    },
    {
      key: "personnel",
      title: "Key personnel signals",
      items:
        personnel.length === 0
          ? [{ label: "Not extracted", detail: "No personnel lines detected.", severity: "info" }]
          : personnel.map((r) => ({
              label: r.label,
              detail: r.detail,
              citation: r.citationText,
            })),
    },
    {
      key: "submission",
      title: "Submission instructions",
      items:
        submission.length === 0
          ? [{ label: "Not extracted", detail: "Confirm due date and form set in source.", severity: "warn" }]
          : submission.map((r) => ({
              label: r.label,
              detail: r.detail,
              citation: r.citationText,
            })),
    },
  ];

  if (input.eligibility) {
    sections.push({
      key: "eligibility",
      title: "Firm eligibility snapshot",
      items: [
        {
          label: input.eligibility.canRecommendGo
            ? "Provisional Go possible"
            : "Do not recommend Go yet",
          detail: input.eligibility.summary,
          severity: input.eligibility.canRecommendGo ? "info" : "block",
        },
        ...input.eligibility.mandatoryFailures.map((f) => ({
          label: f.label,
          detail: `${f.status}: ${f.detail}`,
          severity: "block" as const,
        })),
      ],
    });
  }

  if (input.projectMatchTop?.length) {
    sections.push({
      key: "project_fit",
      title: "Top project matches",
      items: input.projectMatchTop.map((p) => ({
        label: `${p.name} (${p.score})`,
        detail: p.explanation,
      })),
    });
  }

  if (input.employeeMatchTop?.length) {
    sections.push({
      key: "personnel_fit",
      title: "Top personnel matches",
      items: input.employeeMatchTop.map((p) => ({
        label: `${p.name} (${p.score})`,
        detail: p.explanation,
      })),
    });
  }

  const riskItems = [
    ...(input.risks || []),
    ...(kos.length === 0
      ? ["Knockout factors not yet extracted — high process risk."]
      : []),
    ...(input.eligibility && !input.eligibility.canRecommendGo
      ? ["Mandatory firm evidence incomplete."]
      : []),
  ];

  if (riskItems.length) {
    sections.push({
      key: "risks",
      title: "Risks & open questions",
      items: riskItems.map((r) => ({
        label: "Risk",
        detail: r,
        severity: "warn" as const,
      })),
    });
  }

  const recommendedNext: string[] = [];
  if (input.requirements.length === 0) {
    recommendedNext.push("Upload solicitation PDF/DOCX/TXT and run parse/extract jobs.");
  }
  recommendedNext.push("Review Go/No-Go eligibility against verified firm fields.");
  recommendedNext.push("Run project and employee matching; select SF 330 Section F/E candidates.");
  recommendedNext.push("Open application workspace → compliance matrix → human APPROVE → export.");

  return {
    generatedAt: new Date().toISOString(),
    headline: `${input.title} — pursuit brief`,
    modeNote: modeNote(input.extractionMode),
    knockoutCount: kos.length,
    evaluationFactorCount: evals.length,
    sections,
    recommendedNext,
  };
}
