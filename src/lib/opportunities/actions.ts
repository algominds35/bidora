"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  auditLogs,
  opportunities,
  searchProfiles,
} from "@/lib/db/schema";
import { storeAndQueueDocument } from "@/lib/documents/ingest";
import { samGovAdapter } from "@/lib/integrations/procurement/sam/client";
import type { NormalizedOpportunity } from "@/lib/integrations/procurement/types";
import { upsertOpportunityForOrg } from "@/lib/opportunities/upsert";
import { OPPORTUNITY_STAGES } from "@/lib/constants";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireOrgSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

export async function createManualOpportunity(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const title = String(formData.get("title") || "").trim();
  const agency = String(formData.get("agency") || "").trim() || null;
  const location = String(formData.get("location") || "").trim() || null;
  const dueAt = String(formData.get("dueAt") || "").trim() || null;
  const summary = String(formData.get("summary") || "").trim() || null;
  const setAside = String(formData.get("setAside") || "").trim() || null;

  if (!title) return { error: "Title is required." };

  const item: NormalizedOpportunity = {
    sourceId: "manual",
    externalId: `manual-${nanoid(10)}`,
    title,
    agency,
    location,
    dueAt: dueAt ? new Date(dueAt).toISOString() : null,
    postedAt: new Date().toISOString(),
    summary,
    setAside,
    isSynthetic: false,
    naics: [],
    psc: [],
  };

  const result = upsertOpportunityForOrg(session.orgId, item, {
    actorUserId: session.userId,
    stage: "new",
  });

  revalidatePath("/opportunities");
  revalidatePath("/opportunities/discover");
  redirect(`/opportunities/${result.id}`);
}

export async function saveOpportunityToPipeline(
  opportunityId: string,
  stage = "triage",
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const row = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .get();
  if (!row) return { error: "Opportunity not found." };

  const safeStage = OPPORTUNITY_STAGES.includes(stage as (typeof OPPORTUNITY_STAGES)[number])
    ? stage
    : "triage";

  db.update(opportunities)
    .set({
      stage: safeStage,
      savedAt: new Date().toISOString(),
      dismissedAt: null,
      ownerMemberId: session.memberId,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(opportunities.id, opportunityId))
    .run();

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true, message: "Saved to pipeline." };
}

export async function dismissOpportunity(
  opportunityId: string,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  db.update(opportunities)
    .set({
      dismissedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .run();

  revalidatePath("/opportunities");
  revalidatePath("/opportunities/discover");
  return { ok: true };
}

export async function updateOpportunityStage(
  opportunityId: string,
  stage: string,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "pipeline.admin");

  if (!OPPORTUNITY_STAGES.includes(stage as (typeof OPPORTUNITY_STAGES)[number])) {
    return { error: "Invalid stage." };
  }

  db.update(opportunities)
    .set({ stage, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .run();

  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${opportunityId}`);
  revalidatePath("/overview");
  return { ok: true };
}

export async function syncSamGovSearch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireOrgSession();
    authorize(session, "pipeline.admin");

    // Heal /tmp instance graph before FK-sensitive upserts (sources, user, stages).
    const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
    ensureDemoReady();
    reconcileDbSession(session);

    if (!samGovAdapter.configured()) {
      return {
        error:
          "SAM_GOV_API_KEY is not configured. Live SAM.gov notices cannot be fetched. Demo/manual opportunities remain available and are labeled separately.",
      };
    }

    const keywords =
      String(formData.get("keywords") || "").trim() ||
      "architecture engineering";
    const page = await samGovAdapter.search({
      keywords,
      limit: 25,
      offset: 0,
    });

    if (page.meta.message && page.items.length === 0) {
      return { error: page.meta.message };
    }

    if (page.items.length === 0) {
      return {
        error:
          "SAM.gov returned 0 notices for those keywords. Try broader terms (e.g. architecture, engineering).",
      };
    }

    const {
      ensureNeonOrgScaffold,
      neonOpportunitiesEnabled,
      upsertNeonOpportunityForOrg,
    } = await import("@/lib/db/neon-opportunities");
    const useNeon = neonOpportunitiesEnabled();
    if (useNeon) {
      await ensureNeonOrgScaffold({
        orgId: session.orgId,
        orgName: session.orgName,
        orgSlug: session.orgSlug,
      });
    }

    let created = 0;
    let duplicates = 0;
    let failed = 0;
    for (const item of page.items) {
      const liveItem = { ...item, isSynthetic: false as const };
      try {
        if (useNeon) {
          const result = await upsertNeonOpportunityForOrg(
            session.orgId,
            liveItem,
            { stage: "new" },
          );
          if (result.created) created += 1;
          if (result.duplicate) duplicates += 1;
          // Best-effort mirror onto this instance's SQLite for same-request UI.
          try {
            upsertOpportunityForOrg(session.orgId, liveItem, {
              actorUserId: session.userId,
              stage: "new",
            });
          } catch {
            /* ignore sqlite mirror */
          }
        } else {
          const result = upsertOpportunityForOrg(session.orgId, liveItem, {
            actorUserId: session.userId,
            stage: "new",
          });
          if (result.created) created += 1;
          if (result.duplicate) duplicates += 1;
        }
      } catch (err) {
        failed += 1;
        console.error(
          "[bidora] sam upsert failed",
          item.externalId,
          err instanceof Error ? err.message : err,
        );
      }
    }

    try {
      db.insert(auditLogs)
        .values({
          id: nanoid(),
          orgId: session.orgId,
          actorUserId: session.userId,
          action: "sam.sync",
          entityType: "opportunity",
          entityId: null,
          meta: JSON.stringify({
            created,
            duplicates,
            failed,
            keywords,
            total: page.total,
          }),
        })
        .run();
    } catch (err) {
      console.error(
        "[bidora] sam.sync audit failed",
        err instanceof Error ? err.message : err,
      );
    }

    revalidatePath("/opportunities");
    revalidatePath("/opportunities/discover");
    revalidatePath("/overview");

    if (created + duplicates === 0) {
      return {
        error:
          failed > 0
            ? `SAM.gov returned ${page.items.length} notices but none could be saved (${failed} failed). Try Sync again.`
            : "SAM.gov sync saved 0 notices. Try Sync again.",
      };
    }

    return {
      ok: true,
      message: `SAM.gov sync: ${created} new, ${duplicates} updated${failed ? `, ${failed} failed` : ""}${useNeon ? " (Neon durable)" : ""}.`,
    };
  } catch (err) {
    console.error(
      "[bidora] syncSamGovSearch",
      err instanceof Error ? err.message : err,
    );
    const msg = err instanceof Error ? err.message : "";
    if (msg === "FORBIDDEN") {
      return { error: "You do not have permission to sync SAM.gov." };
    }
    if (/abort|timeout|429|rate limit/i.test(msg)) {
      return {
        error:
          msg ||
          "Sync timed out or SAM.gov rate-limited. Refresh, wait 2–3 minutes, then Sync once.",
      };
    }
    return {
      error:
        "SAM.gov sync failed. Refresh the page, wait a bit, then Sync once. If Neon is set, check Settings → Integrations.",
    };
  }
}

export async function saveSearchProfile(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Profile name is required." };

  const id = String(formData.get("id") || "") || nanoid();
  const payload = {
    name,
    keywords: String(formData.get("keywords") || "").trim() || null,
    disciplines: JSON.stringify(
      String(formData.get("disciplines") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
    states: JSON.stringify(
      String(formData.get("states") || "")
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    ),
    naics: JSON.stringify(
      String(formData.get("naics") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
    psc: JSON.stringify(
      String(formData.get("psc") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
    setAside: String(formData.get("setAside") || "").trim() || null,
    sources: JSON.stringify(["sam_gov", "manual"]),
    isActive: true,
    updatedAt: new Date().toISOString(),
  };

  const existing = db
    .select()
    .from(searchProfiles)
    .where(and(eq(searchProfiles.id, id), eq(searchProfiles.orgId, session.orgId)))
    .get();

  if (existing) {
    db.update(searchProfiles).set(payload).where(eq(searchProfiles.id, id)).run();
  } else {
    db.insert(searchProfiles)
      .values({
        id,
        orgId: session.orgId,
        createdBy: session.userId,
        ...payload,
      })
      .run();
  }

  revalidatePath("/opportunities/profiles");
  revalidatePath("/opportunities/discover");
  return { ok: true, message: "Search profile saved." };
}

export async function deleteSearchProfile(formData: FormData): Promise<void> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");
  const id = String(formData.get("id") || "");
  if (!id) return;
  db.delete(searchProfiles)
    .where(and(eq(searchProfiles.id, id), eq(searchProfiles.orgId, session.orgId)))
    .run();
  revalidatePath("/opportunities/profiles");
}

export async function uploadOpportunityDocument(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const opportunityId = String(formData.get("opportunityId") || "");
  const file = formData.get("file");
  if (!opportunityId) return { error: "Missing opportunity." };
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a PDF, DOCX, or TXT file." };
  }

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  const buffer = Buffer.from(await file.arrayBuffer());
  await storeAndQueueDocument({
    orgId: session.orgId,
    opportunityId,
    filename: file.name,
    contentType: file.type || "application/octet-stream",
    buffer,
    createdBy: session.userId,
  });

  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true, message: "Upload queued for parse." };
}
