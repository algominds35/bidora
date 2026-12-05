import { describe, expect, it } from "vitest";
import { SF330_SECTIONS, DEFAULT_CHECKLIST } from "@/lib/applications/sf330";

/**
 * Structural SF 330 / compliance invariants that do not need a live DB.
 * Full matrix persistence is covered via packages e2e + seed path.
 */
describe("SF 330 / compliance structure", () => {
  it("defines Part I sections A–H", () => {
    const keys = SF330_SECTIONS.map((s) => s.key);
    expect(keys).toContain("sf330_a");
    expect(keys).toContain("sf330_e");
    expect(keys).toContain("sf330_f");
    expect(keys).toContain("sf330_h");
    expect(SF330_SECTIONS.length).toBeGreaterThanOrEqual(8);
  });

  it("checklist includes human approval and compliance gates", () => {
    const blob = JSON.stringify(DEFAULT_CHECKLIST).toLowerCase();
    expect(blob).toMatch(/human approval|approve/);
    expect(blob).toMatch(/compliance/);
    expect(DEFAULT_CHECKLIST.some((c) => c.required)).toBe(true);
    expect(DEFAULT_CHECKLIST.length).toBeGreaterThan(3);
  });
});
