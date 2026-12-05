/**
 * Core Eight — VOUND-critical Bidora capabilities with honest credential states.
 * Status is derived from code paths + env — never claims live integrations without keys.
 */

import {
  aiConfigured,
  samGovConfigured,
  stripeConfigured,
  emailConfigured,
} from "@/lib/auth/config";

export type CoreEightId =
  | "sam_discovery"
  | "search_profiles"
  | "solicitation_analysis"
  | "eligibility"
  | "project_matching"
  | "employee_matching"
  | "sf330_form_fill"
  | "compliance";

export type CapabilityState = "works_offline" | "needs_credentials" | "partial";

export type CoreEightCapability = {
  id: CoreEightId;
  number: number;
  name: string;
  parityRefs: string[];
  state: CapabilityState;
  testPath: string;
  verify: string;
  notes: string;
};

export function getCoreEightStatus(): {
  generatedAt: string;
  credentials: {
    samGov: boolean;
    ai: boolean;
    stripe: boolean;
    email: boolean;
  };
  capabilities: CoreEightCapability[];
} {
  const sam = samGovConfigured();
  const ai = aiConfigured();

  const capabilities: CoreEightCapability[] = [
    {
      id: "sam_discovery",
      number: 1,
      name: "SAM.gov opportunity discovery",
      parityRefs: ["#1"],
      state: sam ? "partial" : "works_offline",
      testPath: "/opportunities/discover",
      verify:
        "Discover lists org notices; Sync SAM.gov returns honest error without SAM_GOV_API_KEY; synthetic rows labeled.",
      notes: sam
        ? "Offline demo + Discover work; live Opportunities API sync is keyed and available."
        : "Offline: demo/manual notices + Sync shows setup-needed — never invents live tenders.",
    },
    {
      id: "search_profiles",
      number: 2,
      name: "Intelligent search profiles",
      parityRefs: ["#3"],
      state: ai ? "partial" : "works_offline",
      testPath: "/opportunities/profiles",
      verify:
        "CRUD profiles; Discover filters by keywords/NAICS/state/set-aside with scored hits.",
      notes: ai
        ? "Keyword + structured scoring works; semantic/vector boost still pending embeddings."
        : "Keyword + structured match offline. Semantic mode unavailable without AI/embeddings.",
    },
    {
      id: "solicitation_analysis",
      number: 3,
      name: "Solicitation analysis & pursuit brief",
      parityRefs: ["#5", "#6"],
      state: ai ? "partial" : "works_offline",
      testPath: "/opportunities",
      verify:
        "Opportunity Brief tab shows KO/evaluation/personnel/submission with citations; docs parse → requirements.",
      notes: ai
        ? "Heuristic/seed brief works; live LLM extraction adapter not fully wired (ai_pending)."
        : "Heuristic extraction + seeded demo requirements — labeled, citation-backed where possible.",
    },
    {
      id: "eligibility",
      number: 4,
      name: "Go/No-Go eligibility",
      parityRefs: ["#7"],
      state: "works_offline",
      testPath: "/opportunities",
      verify:
        "Go/No-Go tab lists mandatory failures explicitly; decision can be recorded.",
      notes: "Deterministic vs verified firm profile fields (UEI, SAM, certs, NAICS).",
    },
    {
      id: "project_matching",
      number: 5,
      name: "Project / reference matching",
      parityRefs: ["#8", "#9"],
      state: "works_offline",
      testPath: "/opportunities",
      verify:
        "Matching tab ranks library projects with criterion hits × completeness dampening.",
      notes: "Structured/keyword explainability; not claiming vector semantic parity yet.",
    },
    {
      id: "employee_matching",
      number: 6,
      name: "Employee / key-personnel matching",
      parityRefs: ["#8"],
      state: "works_offline",
      testPath: "/opportunities",
      verify:
        "Matching tab ranks people for Section E with discipline/license/experience hits.",
      notes: "Explainable weighted hits; availability and review-status penalties applied.",
    },
    {
      id: "sf330_form_fill",
      number: 7,
      name: "SF 330 / form pre-fill",
      parityRefs: ["#11", "#13", "#15"],
      state: "works_offline",
      testPath: "/packages",
      verify:
        "Prepare application from verified library; Part I A–H + Part II; blank signature; PDF/ZIP export.",
      notes: "Never fabricates qualifications or signatures.",
    },
    {
      id: "compliance",
      number: 8,
      name: "Compliance matrix & package review",
      parityRefs: ["#12"],
      state: "works_offline",
      testPath: "/packages",
      verify:
        "Compliance separates deterministic vs judgment issues; human APPROVE required before finalize.",
      notes: "Blocking checks for missing verified evidence; evaluation coverage is judgment.",
    },
  ];

  return {
    generatedAt: new Date().toISOString(),
    credentials: {
      samGov: sam,
      ai,
      stripe: stripeConfigured(),
      email: emailConfigured(),
    },
    capabilities,
  };
}

export function coreEightSummaryLine(
  caps: CoreEightCapability[] = getCoreEightStatus().capabilities,
): string {
  const offline = caps.filter((c) => c.state === "works_offline").length;
  const partial = caps.filter((c) => c.state === "partial").length;
  const keyed = caps.filter((c) => c.state === "needs_credentials").length;
  return `${offline} offline-testable · ${partial} partial · ${keyed} credential-gated`;
}
