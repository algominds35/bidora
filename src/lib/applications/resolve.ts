import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  DEMO_IDS,
  DEMO_SF330_EXTERNAL_IDS,
  stableDemoApplicationId,
} from "@/lib/db/vercel-bootstrap";
import { applications, opportunities, orgs } from "@/lib/db/schema";
import { populateApplicationFromLibrary } from "@/lib/applications/populate";
import { persistComplianceChecks } from "@/lib/applications/compliance";

function orgAllowsDemoRemap(orgId: string): boolean {
  if (orgId === DEMO_IDS.orgId || orgId.startsWith("demo_org_")) return true;
  const org = db
    .select({ isDemo: orgs.isDemo })
    .from(orgs)
    .where(eq(orgs.id, orgId))
    .get();
  return Boolean(org?.isDemo);
}

/**
 * Resolve an application id that may be stale across Vercel /tmp SQLite
 * instances (nanoid from another lambda). Prefer exact id, then opportunity,
 * then stable demo package ids.
 */
export function resolveApplicationId(
  orgId: string,
  applicationId: string,
  opportunityId?: string | null,
): string | null {
  if (!applicationId && !opportunityId) return null;

  if (applicationId) {
    const direct = db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(eq(applications.id, applicationId), eq(applications.orgId, orgId)),
      )
      .get();
    if (direct) return direct.id;
  }

  if (opportunityId) {
    const byOpp = db
      .select({ id: applications.id })
      .from(applications)
      .where(
        and(
          eq(applications.orgId, orgId),
          eq(applications.opportunityId, opportunityId),
        ),
      )
      .get();
    if (byOpp) return byOpp.id;
  }

  // Demo cold-start: map orphaned nanoid URLs onto seeded demo packages.
  if (orgAllowsDemoRemap(orgId)) {
    for (const externalId of DEMO_SF330_EXTERNAL_IDS) {
      const stableId = stableDemoApplicationId(externalId, orgId);
      const byStable = db
        .select({ id: applications.id })
        .from(applications)
        .where(
          and(eq(applications.id, stableId), eq(applications.orgId, orgId)),
        )
        .get();
      if (byStable) return byStable.id;

      const opp = db
        .select({ id: opportunities.id })
        .from(opportunities)
        .where(
          and(
            eq(opportunities.orgId, orgId),
            eq(opportunities.externalId, externalId),
          ),
        )
        .get();
      if (!opp) continue;
      const byOpp = db
        .select({ id: applications.id })
        .from(applications)
        .where(
          and(
            eq(applications.orgId, orgId),
            eq(applications.opportunityId, opp.id),
          ),
        )
        .get();
      if (byOpp) return byOpp.id;
    }

    const any = db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(applications.orgId, orgId))
      .all();
    if (any.length === 1) return any[0]!.id;
  }

  return null;
}

/** Ensure demo SF 330 rows exist and sections are populated from the library. */
export function ensureDemoSf330Packages(orgId: string): void {
  for (const externalId of DEMO_SF330_EXTERNAL_IDS) {
    const appId = stableDemoApplicationId(externalId, orgId);
    let app = db
      .select()
      .from(applications)
      .where(and(eq(applications.id, appId), eq(applications.orgId, orgId)))
      .get();

    if (!app) {
      const opp = db
        .select()
        .from(opportunities)
        .where(
          and(
            eq(opportunities.orgId, orgId),
            eq(opportunities.externalId, externalId),
          ),
        )
        .get();
      if (!opp) continue;

      const existing = db
        .select()
        .from(applications)
        .where(
          and(
            eq(applications.orgId, orgId),
            eq(applications.opportunityId, opp.id),
          ),
        )
        .get();
      if (existing) {
        app = existing;
      } else {
        continue; // bootstrap should have inserted; skip if opp graph incomplete
      }
    }

    try {
      populateApplicationFromLibrary({
        applicationId: app.id,
        orgId,
      });
      persistComplianceChecks(app.id, orgId);
    } catch {
      // Library may still be hydrating on a brand-new /tmp — ignore.
    }
  }
}

export function isDemoOrgId(orgId: string | null | undefined): boolean {
  if (!orgId) return false;
  return orgAllowsDemoRemap(orgId);
}
