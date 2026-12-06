import { describe, expect, it } from "vitest";
import { buildPursuitBrief } from "@/lib/analysis/brief";
import { DEMO_SOLICITATION_TEXT } from "@/lib/analysis/demo-solicitation";
import {
  extractRequirementsHeuristic,
  resolveExtractionMode,
} from "@/lib/analysis/extract";

describe("extractRequirementsHeuristic", () => {
  it("extracts knockout and evaluation lines from demo solicitation", () => {
    const reqs = extractRequirementsHeuristic(DEMO_SOLICITATION_TEXT);
    expect(reqs.length).toBeGreaterThanOrEqual(4);
    expect(reqs.some((r) => r.isKnockout)).toBe(true);
    expect(reqs.some((r) => r.category === "evaluation")).toBe(true);
    expect(reqs.every((r) => r.confidence <= 0.55)).toBe(true);
    expect(reqs.every((r) => r.citationText.length > 0)).toBe(true);
  });

  it("returns honest extraction mode labels", () => {
    expect(resolveExtractionMode(false)).toBe("heuristic");
    expect(resolveExtractionMode(true)).toBe("ai");
  });

  it("extracts cited scope lines from narrative pre-solicitations", () => {
    const text = [
      "GPO East Substation AE Design Addition.",
      "The proposed design will outline a new structural HVAC enclosure for the East Substation.",
      "Completed SF 330s shall be submitted by the response date.",
      "Key personnel must include a registered architect.",
    ].join("\n");
    const reqs = extractRequirementsHeuristic(text);
    expect(reqs.some((r) => r.category === "scope")).toBe(true);
    expect(reqs.some((r) => /sf\s*330/i.test(r.detail))).toBe(true);
    expect(reqs.every((r) => text.includes(r.citationText.slice(0, 24)))).toBe(
      true,
    );
  });
});

describe("buildPursuitBrief", () => {
  it("builds a cited brief with KO count and next steps", () => {
    const reqs = extractRequirementsHeuristic(DEMO_SOLICITATION_TEXT);
    const brief = buildPursuitBrief({
      title: "A/E Services — Regional Medical Center Modernization",
      agency: "Dept. of Veterans Affairs",
      location: "Denver, CO",
      dueAt: new Date().toISOString(),
      setAside: "Unrestricted",
      summary: "Synthetic demo summary",
      extractionMode: "heuristic",
      requirements: reqs,
      eligibility: {
        canRecommendGo: true,
        summary: "Mandatory firm evidence present.",
        mandatoryFailures: [],
        criteria: [],
      },
      projectMatchTop: [
        {
          name: "Mountain View VA Outpatient Clinic Expansion",
          score: 72,
          explanation: "Healthcare + federal hits",
        },
      ],
      employeeMatchTop: [
        {
          name: "Jordan Blake",
          score: 60,
          explanation: "Architecture discipline hit",
        },
      ],
    });

    expect(brief.knockoutCount).toBeGreaterThan(0);
    expect(brief.sections.some((s) => s.key === "knockouts")).toBe(true);
    expect(brief.sections.some((s) => s.key === "project_fit")).toBe(true);
    expect(brief.recommendedNext.length).toBeGreaterThanOrEqual(3);
    expect(brief.modeNote.toLowerCase()).toContain("heuristic");
  });
});
