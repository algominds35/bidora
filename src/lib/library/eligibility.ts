/**
 * Go/No-Go eligibility against verified company data.
 *
 * Lanes:
 *  - federal_readiness: general SAM/UEI/insurance/reps readiness (missing ≠ auto-fail)
 *  - solicitation_specific: set-aside conflicts + KO requirements from extraction
 *
 * Missing company information is recorded as missing_evidence, not not_satisfied.
 */

export type CriterionStatus =
  | "satisfied"
  | "not_satisfied"
  | "missing_evidence"
  | "needs_review"
  | "not_applicable";

export type CriterionLane = "federal_readiness" | "solicitation_specific";

export type EligibilityCriterion = {
  key: string;
  label: string;
  category: "mandatory" | "preferred" | "informational";
  lane: CriterionLane;
  status: CriterionStatus;
  evidence: string;
  detail: string;
};

export type OrgEligibilityInput = {
  name: string;
  uei: string | null;
  cageCode: string | null;
  samRegistrationStatus: string | null;
  samExpiration: string | null;
  certifications: string | null; // JSON
  insurance: string | null; // JSON
  authorizedReps: string | null; // JSON
  disciplines: string | null;
  primaryNaics: string | null;
};

export type OpportunityEligibilityInput = {
  title: string;
  setAside: string | null;
  naics: string | null;
  summary: string | null;
  requirements: Array<{
    category: string;
    label: string;
    detail: string | null;
    isKnockout: boolean;
  }>;
};

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function parseNaics(raw: string | null): string[] {
  const v = parseJson<unknown>(raw, []);
  return Array.isArray(v) ? v.map(String) : [];
}

export function evaluateEligibility(
  org: OrgEligibilityInput,
  opportunity: OpportunityEligibilityInput,
): {
  criteria: EligibilityCriterion[];
  /** True blockers only (explicit not_satisfied). */
  mandatoryFailures: EligibilityCriterion[];
  /** Firm profile gaps to complete — not automatic fails. */
  missingEvidence: EligibilityCriterion[];
  federalReadiness: EligibilityCriterion[];
  solicitationSpecific: EligibilityCriterion[];
  canRecommendGo: boolean;
  summary: string;
} {
  const criteria: EligibilityCriterion[] = [];
  const now = Date.now();

  // UEI — readiness gap if missing
  criteria.push({
    key: "uei",
    label: "SAM Unique Entity ID on file",
    category: "mandatory",
    lane: "federal_readiness",
    status: org.uei ? "satisfied" : "missing_evidence",
    evidence: org.uei ? `UEI ${org.uei}` : "No UEI stored on firm profile",
    detail: "Federal pursuits typically require an active SAM UEI.",
  });

  // SAM registration
  const samStatus = (org.samRegistrationStatus || "").toLowerCase();
  let samCriterion: EligibilityCriterion;
  if (!org.samRegistrationStatus) {
    samCriterion = {
      key: "sam_status",
      label: "SAM.gov registration status verified",
      category: "mandatory",
      lane: "federal_readiness",
      status: "missing_evidence",
      evidence: "SAM registration status not recorded",
      detail: "Record active/inactive SAM status on the firm profile.",
    };
  } else if (samStatus === "active") {
    const exp = org.samExpiration ? Date.parse(org.samExpiration) : null;
    if (exp != null && !Number.isNaN(exp) && exp < now) {
      samCriterion = {
        key: "sam_status",
        label: "SAM.gov registration status verified",
        category: "mandatory",
        lane: "federal_readiness",
        status: "not_satisfied",
        evidence: `Status active but expiration ${org.samExpiration} is past`,
        detail: "Renew SAM registration before submitting.",
      };
    } else {
      samCriterion = {
        key: "sam_status",
        label: "SAM.gov registration status verified",
        category: "mandatory",
        lane: "federal_readiness",
        status: "satisfied",
        evidence: `SAM status active${org.samExpiration ? `; expires ${org.samExpiration}` : ""}`,
        detail: "Firm SAM registration appears current in Bidora records.",
      };
    }
  } else {
    samCriterion = {
      key: "sam_status",
      label: "SAM.gov registration status verified",
      category: "mandatory",
      lane: "federal_readiness",
      status: "not_satisfied",
      evidence: `SAM status: ${org.samRegistrationStatus}`,
      detail: "Inactive SAM status blocks federal eligibility.",
    };
  }
  criteria.push(samCriterion);

  criteria.push({
    key: "cage",
    label: "CAGE code on file",
    category: "preferred",
    lane: "federal_readiness",
    status: org.cageCode ? "satisfied" : "missing_evidence",
    evidence: org.cageCode || "No CAGE code stored",
    detail: "Often required for DoD; preferred for federal packages.",
  });

  const insurance = parseJson<Record<string, unknown>>(org.insurance, {});
  const hasInsurance = Object.keys(insurance).length > 0;
  criteria.push({
    key: "insurance",
    label: "Insurance certificates on file",
    category: "mandatory",
    lane: "federal_readiness",
    status: hasInsurance ? "satisfied" : "missing_evidence",
    evidence: hasInsurance
      ? `Policies: ${Object.keys(insurance).join(", ")}`
      : "No insurance JSON on firm profile",
    detail: "Solicitations usually require evidence of coverage.",
  });

  const reps = parseJson<unknown[]>(org.authorizedReps, []);
  criteria.push({
    key: "authorized_reps",
    label: "Authorized signing representatives",
    category: "mandatory",
    lane: "federal_readiness",
    status: reps.length > 0 ? "satisfied" : "missing_evidence",
    evidence:
      reps.length > 0
        ? `${reps.length} authorized rep(s) on file`
        : "No authorized representatives recorded",
    detail: "Needed for proposal certifications and SF 330 signatures.",
  });

  // Set-aside vs certifications — solicitation-specific
  const certs = parseJson<Record<string, boolean>>(org.certifications, {});
  const setAside = (opportunity.setAside || "").toLowerCase();
  if (!setAside || setAside.includes("unrestricted") || setAside === "none") {
    criteria.push({
      key: "set_aside",
      label: "Set-aside eligibility",
      category: "informational",
      lane: "solicitation_specific",
      status: "not_applicable",
      evidence: opportunity.setAside || "No set-aside specified",
      detail: "Unrestricted or unspecified — set-aside certs not required.",
    });
  } else {
    const mapping: Array<{ needle: string; cert: string }> = [
      { needle: "small business", cert: "small_business" },
      { needle: "sdvosb", cert: "sdvosb" },
      { needle: "wosb", cert: "wosb" },
      { needle: "wbe", cert: "wbe" },
      { needle: "dbe", cert: "dbe" },
      { needle: "8(a)", cert: "eight_a" },
      { needle: "hubzone", cert: "hubzone" },
    ];
    const needed = mapping.find((m) => setAside.includes(m.needle));
    if (!needed) {
      criteria.push({
        key: "set_aside",
        label: "Set-aside eligibility",
        category: "mandatory",
        lane: "solicitation_specific",
        status: "needs_review",
        evidence: `Set-aside “${opportunity.setAside}” — map to firm cert manually`,
        detail: "Unknown set-aside type; human review required.",
      });
    } else if (certs[needed.cert] === true) {
      criteria.push({
        key: "set_aside",
        label: "Set-aside eligibility",
        category: "mandatory",
        lane: "solicitation_specific",
        status: "satisfied",
        evidence: `Firm cert ${needed.cert}=true matches set-aside`,
        detail: "Certification on firm profile satisfies set-aside.",
      });
    } else if (needed.cert in certs && certs[needed.cert] === false) {
      criteria.push({
        key: "set_aside",
        label: "Set-aside eligibility",
        category: "mandatory",
        lane: "solicitation_specific",
        status: "not_satisfied",
        evidence: `Firm cert ${needed.cert}=false; set-aside requires it`,
        detail: "Do not pursue as prime under this set-aside without the cert.",
      });
    } else {
      criteria.push({
        key: "set_aside",
        label: "Set-aside eligibility",
        category: "mandatory",
        lane: "solicitation_specific",
        status: "missing_evidence",
        evidence: `No ${needed.cert} flag on firm certifications`,
        detail: "Record the certification or mark not eligible — treated as missing evidence, not an automatic fail.",
      });
    }
  }

  const oppNaics = parseNaics(opportunity.naics);
  const orgNaics = parseNaics(org.primaryNaics);
  if (oppNaics.length === 0) {
    criteria.push({
      key: "naics",
      label: "NAICS alignment",
      category: "preferred",
      lane: "solicitation_specific",
      status: "not_applicable",
      evidence: "Opportunity has no NAICS codes stored",
      detail: "Cannot evaluate NAICS fit.",
    });
  } else if (orgNaics.length === 0) {
    criteria.push({
      key: "naics",
      label: "NAICS alignment",
      category: "preferred",
      lane: "federal_readiness",
      status: "missing_evidence",
      evidence: "Firm primary NAICS not set",
      detail: "Add primary NAICS on firm profile.",
    });
  } else {
    const hit = oppNaics.some((n) => orgNaics.includes(n));
    criteria.push({
      key: "naics",
      label: "NAICS alignment",
      category: "preferred",
      lane: "solicitation_specific",
      status: hit ? "satisfied" : "not_satisfied",
      evidence: hit
        ? `Overlap: ${oppNaics.filter((n) => orgNaics.includes(n)).join(", ")}`
        : `Opp ${oppNaics.join(", ")} vs firm ${orgNaics.join(", ")}`,
      detail: hit
        ? "At least one NAICS overlaps."
        : "No NAICS overlap — review relevance carefully.",
    });
  }

  // Knockout requirements from extraction — solicitation-specific, human verify
  for (const req of opportunity.requirements.filter((r) => r.isKnockout)) {
    criteria.push({
      key: `ko:${req.label.slice(0, 40)}`,
      label: `KO: ${req.label}`,
      category: "mandatory",
      lane: "solicitation_specific",
      status: "needs_review",
      evidence: req.detail || req.label,
      detail:
        "Knockout factor from solicitation — human must verify against firm evidence. Not auto-passed.",
    });
  }

  const federalReadiness = criteria.filter((c) => c.lane === "federal_readiness");
  const solicitationSpecific = criteria.filter(
    (c) => c.lane === "solicitation_specific",
  );

  // True blockers only — explicit not_satisfied (not missing firm fields).
  const mandatoryFailures = criteria.filter(
    (c) => c.category === "mandatory" && c.status === "not_satisfied",
  );
  const missingEvidence = criteria.filter((c) => c.status === "missing_evidence");

  const hardSolicitationBlock = solicitationSpecific.some(
    (c) => c.category === "mandatory" && c.status === "not_satisfied",
  );
  const openKoReviews = solicitationSpecific.some(
    (c) => c.category === "mandatory" && c.status === "needs_review",
  );

  // Missing firm evidence does not auto-fail Go; hard fails and open KOs do.
  const canRecommendGo =
    !hardSolicitationBlock &&
    mandatoryFailures.length === 0 &&
    !openKoReviews;

  const gapLabels = missingEvidence.map((c) => c.label);
  const failLabels = mandatoryFailures.map((c) => c.label);
  const summaryParts: string[] = [];
  if (canRecommendGo && gapLabels.length === 0) {
    summaryParts.push(
      "No hard mandatory failures — Go is eligible pending BD judgment.",
    );
  } else if (canRecommendGo) {
    summaryParts.push(
      `No hard fails; complete missing evidence: ${gapLabels.join("; ")}.`,
    );
  } else {
    if (failLabels.length) {
      summaryParts.push(`Hard blockers: ${failLabels.join("; ")}.`);
    }
    if (openKoReviews) {
      summaryParts.push("Open solicitation KO reviews require human verification.");
    }
    if (gapLabels.length) {
      summaryParts.push(`Missing evidence (not auto-fail): ${gapLabels.join("; ")}.`);
    }
  }

  return {
    criteria,
    mandatoryFailures,
    missingEvidence,
    federalReadiness,
    solicitationSpecific,
    canRecommendGo,
    summary: summaryParts.join(" "),
  };
}
