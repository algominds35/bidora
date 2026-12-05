import { describe, expect, it } from "vitest";
import { nanoid } from "nanoid";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { opportunities, orgs } from "@/lib/db/schema";
import { upsertOpportunityForOrg } from "@/lib/opportunities/upsert";
import type { NormalizedOpportunity } from "@/lib/integrations/procurement/types";

function item(externalId: string, title: string): NormalizedOpportunity {
  return {
    sourceId: "manual",
    externalId,
    title,
    agency: "Test Agency",
    location: "CO",
    postedAt: new Date().toISOString(),
    dueAt: null,
    naics: ["541310"],
    psc: [],
    setAside: null,
    estimatedValue: null,
    summary: "unit test",
    noticeType: "Invited RFP",
    solicitationNumber: externalId,
    sourceUrl: null,
    isSynthetic: true,
    amendmentOfExternalId: null,
    rawMetadata: { test: true },
  };
}

describe("upsertOpportunityForOrg dedupe", () => {
  it("updates existing row instead of inserting duplicate", () => {
    const org = db.select().from(orgs).limit(1).get();
    if (!org) return;

    const externalId = `UNIT-DEDUP-${nanoid(6)}`;
    const first = upsertOpportunityForOrg(org.id, item(externalId, "First title"));
    expect(first.created).toBe(true);
    expect(first.duplicate).toBe(false);

    const second = upsertOpportunityForOrg(
      org.id,
      item(externalId, "Updated title"),
    );
    expect(second.created).toBe(false);
    expect(second.duplicate || second.updated).toBe(true);
    expect(second.id).toBe(first.id);

    const rows = db
      .select()
      .from(opportunities)
      .where(
        and(
          eq(opportunities.orgId, org.id),
          eq(opportunities.externalId, externalId),
        ),
      )
      .all();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.title).toBe("Updated title");
  });
});
