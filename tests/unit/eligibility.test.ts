import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/lib/library/eligibility";

const baseOrg = {
  name: "Northridge Collaborative",
  uei: "DEMO123UEI456",
  cageCode: "1DEMO",
  samRegistrationStatus: "active",
  samExpiration: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
  certifications: JSON.stringify({ small_business: true, sdvosb: false }),
  insurance: JSON.stringify({ general_liability: "GL-1" }),
  authorizedReps: JSON.stringify([{ fullName: "Alex Rivera" }]),
  disciplines: JSON.stringify(["architecture", "civil"]),
  primaryNaics: JSON.stringify(["541310"]),
};

const baseOpp = {
  title: "A/E Courthouse Annex",
  setAside: null as string | null,
  naics: JSON.stringify(["541310"]),
  summary: "Architecture-engineering QBS",
  requirements: [] as Array<{
    category: string;
    label: string;
    detail: string | null;
    isKnockout: boolean;
  }>,
};

describe("evaluateEligibility", () => {
  it("recommends Go when mandatory firm evidence is present", () => {
    const result = evaluateEligibility(baseOrg, baseOpp);
    expect(result.mandatoryFailures).toEqual([]);
    expect(result.missingEvidence).toEqual([]);
    expect(result.canRecommendGo).toBe(true);
    expect(result.criteria.some((c) => c.key === "uei" && c.status === "satisfied")).toBe(
      true,
    );
  });

  it("treats missing UEI as missing evidence, not an automatic fail", () => {
    const result = evaluateEligibility({ ...baseOrg, uei: null }, baseOpp);
    expect(result.missingEvidence.map((f) => f.key)).toContain("uei");
    expect(result.mandatoryFailures.map((f) => f.key)).not.toContain("uei");
    expect(
      result.missingEvidence.find((f) => f.key === "uei")?.status,
    ).toBe("missing_evidence");
    expect(result.canRecommendGo).toBe(true);
  });

  it("fails hard when SAM is inactive", () => {
    const result = evaluateEligibility(
      { ...baseOrg, samRegistrationStatus: "inactive" },
      baseOpp,
    );
    expect(result.canRecommendGo).toBe(false);
    expect(result.mandatoryFailures.some((f) => f.key.includes("sam"))).toBe(
      true,
    );
  });

  it("separates federal readiness from solicitation-specific lanes", () => {
    const result = evaluateEligibility(baseOrg, {
      ...baseOpp,
      setAside: "Small Business Set Aside",
      requirements: [
        {
          category: "registration",
          label: "Active SAM registration",
          detail: "Must be active",
          isKnockout: true,
        },
      ],
    });
    expect(result.federalReadiness.some((c) => c.key === "uei")).toBe(true);
    expect(
      result.solicitationSpecific.some((c) =>
        c.label.toLowerCase().includes("active sam"),
      ),
    ).toBe(true);
    expect(result.canRecommendGo).toBe(false); // open KO review
  });

  it("surfaces knockout requirement without burying it", () => {
    const result = evaluateEligibility(baseOrg, {
      ...baseOpp,
      requirements: [
        {
          category: "registration",
          label: "Active SAM registration",
          detail: "Must be active",
          isKnockout: true,
        },
      ],
    });
    const knockout = result.criteria.find((c) =>
      c.label.toLowerCase().includes("active sam"),
    );
    expect(knockout).toBeTruthy();
    expect(knockout?.category).toBe("mandatory");
    expect(knockout?.lane).toBe("solicitation_specific");
  });
});
