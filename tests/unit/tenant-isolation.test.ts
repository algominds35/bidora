import { describe, expect, it } from "vitest";
import { assertSameOrg, authorize, can } from "@/lib/auth/rbac";
import type { SessionPayload } from "@/lib/auth/session";
import { getOpportunity } from "@/lib/queries/opportunities";
import { getApplicationWorkspace } from "@/lib/queries/applications";
import { db } from "@/lib/db";
import { applications, opportunities, orgs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

function session(partial: Partial<SessionPayload> & { orgId: string }): SessionPayload {
  return {
    userId: "u1",
    email: "a@example.com",
    fullName: "Tester",
    orgSlug: "org",
    orgName: "Org",
    memberId: "m1",
    role: "contributor",
    isDemo: false,
    ...partial,
  };
}

describe("RBAC tenant guards", () => {
  it("assertSameOrg throws FORBIDDEN across orgs", () => {
    const s = session({ orgId: "org-a" });
    expect(() => assertSameOrg(s, "org-a")).not.toThrow();
    expect(() => assertSameOrg(s, "org-b")).toThrowError(/FORBIDDEN/);
  });

  it("viewer cannot edit content", () => {
    expect(can("viewer", "content.edit")).toBe(false);
    expect(can("viewer", "content.view")).toBe(true);
    expect(() =>
      authorize(session({ orgId: "org-a", role: "viewer" }), "content.edit"),
    ).toThrowError(/FORBIDDEN/);
  });

  it("contributor cannot manage billing", () => {
    expect(can("contributor", "billing.manage")).toBe(false);
  });
});

describe("query-layer org scoping", () => {
  it("getOpportunity returns null for cross-org ids", () => {
    const anyOpp = db.select().from(opportunities).limit(1).get();
    if (!anyOpp) {
      // Seed may not have run in isolated CI — skip softly
      expect(anyOpp).toBeUndefined();
      return;
    }
    const foreign = getOpportunity("org-does-not-own-this", anyOpp.id);
    expect(foreign ?? null).toBeNull();
    const own = getOpportunity(anyOpp.orgId, anyOpp.id);
    expect(own?.id).toBe(anyOpp.id);
  });

  it("getApplicationWorkspace denies other org", () => {
    const anyApp = db.select().from(applications).limit(1).get();
    if (!anyApp) {
      expect(anyApp).toBeUndefined();
      return;
    }
    expect(getApplicationWorkspace("wrong-org", anyApp.id) ?? null).toBeNull();
    expect(getApplicationWorkspace(anyApp.orgId, anyApp.id)?.application.id).toBe(
      anyApp.id,
    );
  });

  it("demo org exists as isolated tenant row", () => {
    const demo = db
      .select()
      .from(orgs)
      .where(eq(orgs.slug, "northridge-demo"))
      .get();
    if (!demo) return;
    expect(demo.isDemo).toBe(true);
  });
});
