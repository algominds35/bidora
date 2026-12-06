import { describe, expect, it } from "vitest";
import {
  BULK_IMPORT_SOFT_CAP,
  mapBulkCsvRow,
  splitCsvLine,
  __test,
} from "@/lib/integrations/procurement/sam/bulk-csv";

describe("SAM bulk CSV helpers", () => {
  it("soft-caps nationwide import at 3000", () => {
    expect(BULK_IMPORT_SOFT_CAP).toBe(3000);
  });

  it("ae_strict requires NAICS or A/E title, not unrelated keywords", () => {
    const row = {
      Title: "Office supplies procurement",
      Description: "Paper and pens",
      NaicsCode: "424120",
    };
    expect(__test.matchesFilters(row, "architecture engineering", "ae_strict")).toBe(
      false,
    );
    expect(
      __test.matchesFilters(
        { ...row, Title: "A/E Design Services Clinic", NaicsCode: "541310" },
        undefined,
        "ae_strict",
      ),
    ).toBe(true);
  });

  it("splits quoted CSV fields with commas", () => {
    const cols = splitCsvLine(
      `"abc","Title, with comma","Sol1","DEPT",,,,,,"2026-12-01 10:00:00"`,
    );
    expect(cols[0]).toBe("abc");
    expect(cols[1]).toBe("Title, with comma");
    expect(cols[2]).toBe("Sol1");
  });

  it("maps a bulk row to a live non-synthetic opportunity", () => {
    const item = mapBulkCsvRow({
      NoticeId: "notice-1",
      Title: "A/E Design Services Clinic",
      "Sol#": "SOL-1",
      "Department/Ind.Agency": "VA",
      PostedDate: "2026-12-01 10:00:00",
      Type: "Solicitation",
      ResponseDeadLine: "2026-12-20T12:00:00-05:00",
      NaicsCode: "541310",
      ClassificationCode: "C1AA",
      PopCity: "Denver",
      PopState: "CO",
      Active: "Yes",
      SetASide: "Total Small Business",
      Description: "Design services for clinic renovation.",
      Link: "https://sam.gov/opp/notice-1/view",
    });
    expect(item).not.toBeNull();
    expect(item!.externalId).toBe("notice-1");
    expect(item!.isSynthetic).toBe(false);
    expect(item!.sourceId).toBe("sam_gov");
    expect(item!.naics).toContain("541310");
    expect(item!.location).toBe("Denver, CO");
  });
});
