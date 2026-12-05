import { describe, expect, it } from "vitest";
import {
  matchEmployeesToSolicitation,
  matchProjectsToSolicitation,
} from "@/lib/library/matching";

const ctx = {
  title: "VA Medical Center Modernization A/E",
  agency: "Dept. of Veterans Affairs",
  location: "Denver, CO",
  summary: "Architecture and structural engineering for outpatient clinic",
  naics: ["541310"],
  setAside: null as string | null,
  requirements: [
    {
      label: "Healthcare past performance",
      detail: "Prior VA or hospital work",
      category: "past_performance",
    },
  ],
};

describe("matchProjectsToSolicitation", () => {
  it("scores relevant verified projects higher than unrelated ones", () => {
    const results = matchProjectsToSolicitation(
      [
        {
          id: "p1",
          name: "Mountain View VA Outpatient Clinic Expansion",
          ownerClient: "VA",
          locationState: "CO",
          locationCity: "Denver",
          typology: "healthcare",
          ownerType: "federal",
          firmRole: "Architect of Record",
          disciplines: JSON.stringify(["architecture", "structural"]),
          scopeSummary: "VA outpatient clinic modernization",
          relevanceTags: JSON.stringify(["va", "healthcare"]),
          completionYear: 2021,
          completenessScore: 90,
          archivedAt: null,
          reviewStatus: "verified",
        },
        {
          id: "p2",
          name: "Retail Strip Renovation",
          ownerClient: "Private LLC",
          locationState: "FL",
          locationCity: "Miami",
          typology: "retail",
          ownerType: "private",
          firmRole: "Consultant",
          disciplines: JSON.stringify(["interior"]),
          scopeSummary: "Tenant improvement",
          relevanceTags: JSON.stringify(["retail"]),
          completionYear: 2018,
          completenessScore: 40,
          archivedAt: null,
          reviewStatus: "verified",
        },
      ],
      ctx,
    );

    expect(results[0]?.projectId).toBe("p1");
    expect(results[0]!.score).toBeGreaterThan(results[1]!.score);
    expect(results[0]!.explanation.length).toBeGreaterThan(0);
    expect(results[0]!.hits.length).toBeGreaterThan(0);
  });

  it("does not invent hits for empty library", () => {
    expect(matchProjectsToSolicitation([], ctx)).toEqual([]);
  });
});

describe("matchEmployeesToSolicitation", () => {
  it("prefers licensed architects for A/E solicitations", () => {
    const results = matchEmployeesToSolicitation(
      [
        {
          id: "e1",
          fullName: "Jordan Blake",
          title: "Principal Architect",
          disciplines: JSON.stringify(["architecture"]),
          licenses: JSON.stringify([{ state: "CO", type: "RA" }]),
          certifications: JSON.stringify([]),
          resumeSummary: "Healthcare and federal A/E lead",
          yearsExperience: 18,
          availability: "available",
          isActive: true,
          archivedAt: null,
          reviewStatus: "verified",
        },
        {
          id: "e2",
          fullName: "Temp Intern",
          title: "Intern",
          disciplines: JSON.stringify(["admin"]),
          licenses: JSON.stringify([]),
          certifications: JSON.stringify([]),
          resumeSummary: "Office support",
          yearsExperience: 1,
          availability: "available",
          isActive: true,
          archivedAt: null,
          reviewStatus: "needs_review",
        },
      ],
      ctx,
    );
    expect(results[0]?.employeeId).toBe("e1");
    expect(results[0]!.score).toBeGreaterThan(results[1]!.score);
  });
});
