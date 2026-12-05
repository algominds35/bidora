import { describe, expect, it } from "vitest";
import {
  coreEightSummaryLine,
  getCoreEightStatus,
} from "@/lib/core-eight/status";

describe("Core Eight status", () => {
  it("exposes all eight VOUND-critical capabilities", () => {
    const status = getCoreEightStatus();
    expect(status.capabilities).toHaveLength(8);
    expect(status.capabilities.map((c) => c.id)).toEqual([
      "sam_discovery",
      "search_profiles",
      "solicitation_analysis",
      "eligibility",
      "project_matching",
      "employee_matching",
      "sf330_form_fill",
      "compliance",
    ]);
    expect(status.capabilities.every((c) => c.testPath && c.verify)).toBe(true);
    expect(coreEightSummaryLine(status.capabilities)).toMatch(/offline-testable/);
  });
});
