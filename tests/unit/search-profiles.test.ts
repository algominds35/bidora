import { describe, expect, it } from "vitest";
import { scoreOpportunityMatch } from "@/lib/opportunities/match";

describe("search profile scoring", () => {
  const base = {
    title: "Courthouse Annex Design",
    agency: "GSA",
    location: "Salt Lake City, UT",
    summary: "Brooks Act QBS for annex programming",
    naics: ["541310"],
    psc: ["C211"],
    setAside: "Total Small Business",
    estimatedValue: 1_500_000,
  };

  it("scores keyword + structured filters", () => {
    const result = scoreOpportunityMatch(base, {
      keywords: "architecture QBS",
      disciplines: ["architecture"],
      states: ["UT"],
      naics: ["541310"],
      psc: ["C211"],
      setAside: "Small Business",
    });
    expect(result.score).toBeGreaterThanOrEqual(40);
    expect(result.hits.some((h) => h.startsWith("naics:"))).toBe(true);
    expect(result.mode).toBe("keyword");
  });

  it("uses content-aware mode when document text supplies buried keywords", () => {
    const result = scoreOpportunityMatch(
      {
        ...base,
        summary: "Facilities modernization notice",
        contentText:
          "Buried A/E services: architecture engineering SF 330 Part I required for medical clinic.",
      },
      { keywords: "architecture SF 330 medical" },
    );
    expect(result.hits.some((h) => h.startsWith("content_keyword:"))).toBe(true);
    expect(result.mode).toBe("content_aware");
    expect(result.score).toBeGreaterThan(20);
  });
});
