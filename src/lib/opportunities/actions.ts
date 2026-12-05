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

export type SavePipelineSnapshot = {
  sourceId?: string | null;
  externalId?: string | null;
  title?: string | null;
  agency?: string | null;
  location?: string | null;
  dueAt?: string | null;
  noticeType?: string | null;
  summary?: string | null;
  isSynthetic?: boolean;
};

export async function saveOpportunityToPipeline(
  opportunityId: string,
  stage = "triage",
  snapshot?: SavePipelineSnapshot,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const safeStage = OPPORTUNITY_STAGES.includes(stage as (typeof OPPORTUNITY_STAGES)[number])
    ? stage
    : "triage";

  const {
    ensureNeonOrgScaffold,
    neonOpportunitiesEnabled,
    saveNeonOpportunityToPipeline,
    upsertNeonOpportunityToPipeline,
  } = await import("@/lib/db/neon-opportunities");

  let savedSomewhere = false;
  let durableId = opportunityId;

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

  const snap = {
    sourceId: snapshot?.sourceId || row?.sourceId || "sam_gov",
    externalId: snapshot?.externalId || row?.externalId || "",
    title: snapshot?.title || row?.title || "Untitled opportunity",
    agency: snapshot?.agency ?? row?.agency ?? null,
    location: snapshot?.location ?? row?.location ?? null,
    dueAt: snapshot?.dueAt ?? row?.dueAt ?? null,
    noticeType: snapshot?.noticeType ?? row?.noticeType ?? null,
    summary: snapshot?.summary ?? row?.summary ?? null,
    isSynthetic: snapshot?.isSynthetic ?? Boolean(row?.isSynthetic),
  };

  if (neonOpportunitiesEnabled()) {
    try {
      await ensureNeonOrgScaffold({
        orgId: session.orgId,
        orgName: session.orgName,
        orgSlug: session.orgSlug,
      });
      if (snap.externalId) {
        const upserted = await upsertNeonOpportunityToPipeline(
          session.orgId,
          snap,
          { stage: safeStage, ownerMemberId: session.memberId },
        );
        durableId = upserted.id;
        savedSomewhere = true;
      } else {
        savedSomewhere = await saveNeonOpportunityToPipeline(
          session.orgId,
          opportunityId,
          { stage: safeStage, ownerMemberId: session.memberId },
        );
      }
    } catch (err) {
      console.error(
        "[bidora] neon save to pipeline failed",
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (row) {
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
    savedSomewhere = true;
  } else if (snap.externalId) {
    // Persist on this instance too so Discover Stage flips even before Neon.
    try {
      const { upsertOpportunityForOrg } = await import(
        "@/lib/opportunities/upsert"
      );
      const local = upsertOpportunityForOrg(
        session.orgId,
        {
          sourceId: snap.sourceId,
          externalId: snap.externalId,
          title: snap.title,
          agency: snap.agency,
          location: snap.location,
          dueAt: snap.dueAt,
          noticeType: snap.noticeType,
          summary: snap.summary,
          isSynthetic: snap.isSynthetic,
        },
        { actorUserId: session.userId, stage: safeStage },
      );
      durableId = local.id;
      savedSomewhere = true;
    } catch (err) {
      console.error(
        "[bidora] sqlite save mirror failed",
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (!savedSomewhere) {
    return {
      error:
        "Could not save that notice. Sync SAM.gov again, then click Save.",
    };
  }

  revalidatePath("/opportunities");
  revalidatePath("/opportunities/discover");
  revalidatePath(`/opportunities/${durableId}`);
  return {
    ok: true,
    message: neonOpportunitiesEnabled()
      ? "Saved to pipeline."
      : "Saved on this server. Set Neon DATABASE_URL so Pipeline stays filled after refresh.",
  };
}

export async function dismissOpportunity(
  opportunityId: string,
): Promise<ActionState> {
  const session = await requireOrgSession();
  authorize(session, "content.edit");

  const { neonOpportunitiesEnabled, dismissNeonOpportunity } = await import(
    "@/lib/db/neon-opportunities"
  );
  if (neonOpportunitiesEnabled()) {
    try {
      await dismissNeonOpportunity(session.orgId, opportunityId);
    } catch (err) {
      console.error(
        "[bidora] neon dismiss failed",
        err instanceof Error ? err.message : err,
      );
    }
  }

  try {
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
  } catch {
    /* SQLite instance may not have the row */
  }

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

  const { neonOpportunitiesEnabled, updateNeonOpportunityStage } = await import(
    "@/lib/db/neon-opportunities"
  );
  if (neonOpportunitiesEnabled()) {
    try {
      await updateNeonOpportunityStage(session.orgId, opportunityId, stage);
    } catch (err) {
      console.error(
        "[bidora] neon stage update failed",
        err instanceof Error ? err.message : err,
      );
    }
  }

  try {
    db.update(opportunities)
      .set({ stage, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(opportunities.id, opportunityId),
          eq(opportunities.orgId, session.orgId),
        ),
      )
      .run();
  } catch {
    /* SQLite instance may not have the row */
  }

  revalidatePath("/opportunities");
  revalidatePath("/opportunities/discover");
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

    const keywords =
      String(formData.get("keywords") || "").trim() ||
      "architecture engineering";

    /**
     * Primary path: public daily bulk CSV (Data Services) — no API key, no
     * Opportunities API daily quota. Fallback: Opportunities API when keyed.
     * See https://sam.gov/data-services and open.gsa.gov Opportunities API docs.
     */
    let items: import("@/lib/integrations/procurement/types").NormalizedOpportunity[] =
      [];
    let ingestSource: "bulk_csv" | "opportunities_api" = "bulk_csv";
    let bulkScanned = 0;

    try {
      const { searchSamBulkCsv } = await import(
        "@/lib/integrations/procurement/sam/bulk-csv"
      );
      const bulk = await searchSamBulkCsv({
        keywords,
        limit: 25,
        maxScan: 2500,
        timeoutMs: 25_000,
      });
      items = bulk.items;
      bulkScanned = bulk.scanned;
      ingestSource = "bulk_csv";
    } catch (bulkErr) {
      const bulkMsg =
        bulkErr instanceof Error ? bulkErr.message : String(bulkErr);
      console.error("[bidora] sam bulk csv failed; trying Opportunities API", bulkMsg);
      if (!samGovAdapter.configured()) {
        return {
          error: `SAM daily extract failed (${bulkMsg.slice(0, 120)}). Try Load sample notices, or Sync again in a minute.`,
        };
      }
      const page = await samGovAdapter.search({
        keywords,
        limit: 25,
        offset: 0,
      });
      if (page.meta.message && page.items.length === 0) {
        return {
          error: `${page.meta.message} (daily extract also failed: ${bulkMsg.slice(0, 80)})`,
        };
      }
      items = page.items;
      ingestSource = "opportunities_api";
    }

    if (items.length === 0) {
      return {
        error:
          ingestSource === "bulk_csv"
            ? `SAM daily extract scanned ${bulkScanned} notices but found 0 matches for “${keywords}”. Try broader keywords.`
            : "SAM.gov returned 0 notices for those keywords. Try broader terms (e.g. architecture, engineering).",
      };
    }

    const {
      ensureNeonOrgScaffold,
      neonOpportunitiesEnabled,
      upsertNeonOpportunityForOrg,
    } = await import("@/lib/db/neon-opportunities");
    let useNeon = neonOpportunitiesEnabled();
    if (useNeon) {
      try {
        await ensureNeonOrgScaffold({
          orgId: session.orgId,
          orgName: session.orgName,
          orgSlug: session.orgSlug,
        });
      } catch (neonErr) {
        console.error(
          "[bidora] neon scaffold failed; continuing with SQLite",
          neonErr instanceof Error ? neonErr.message : neonErr,
        );
        useNeon = false;
      }
    }

    let created = 0;
    let duplicates = 0;
    let failed = 0;
    for (const item of items) {
      const liveItem = { ...item, isSynthetic: false as const };
      try {
        let saved = false;
        if (useNeon) {
          try {
            const result = await upsertNeonOpportunityForOrg(
              session.orgId,
              liveItem,
              { stage: "new" },
            );
            if (result.created) created += 1;
            if (result.duplicate) duplicates += 1;
            saved = true;
            try {
              upsertOpportunityForOrg(session.orgId, liveItem, {
                actorUserId: session.userId,
                stage: "new",
              });
            } catch {
              /* ignore sqlite mirror */
            }
          } catch (neonUpsertErr) {
            console.error(
              "[bidora] neon upsert failed; sqlite fallback",
              neonUpsertErr instanceof Error
                ? neonUpsertErr.message
                : neonUpsertErr,
            );
            useNeon = false;
          }
        }
        if (!saved) {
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
            ingestSource,
            bulkScanned,
            total: items.length,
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
            ? `SAM returned ${items.length} notices but none could be saved (${failed} failed). Try Sync again.`
            : "SAM sync saved 0 notices. Try Sync again.",
      };
    }

    const via =
      ingestSource === "bulk_csv"
        ? "daily extract"
        : "Opportunities API";
    return {
      ok: true,
      message: `SAM.gov sync (${via}): ${created} new, ${duplicates} updated${failed ? `, ${failed} failed` : ""}${useNeon ? " · Neon" : ""}.`,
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
      error: msg
        ? `SAM.gov sync failed: ${msg.slice(0, 180)}. Try Load sample notices, or Sync again.`
        : "SAM.gov sync failed. Try Load sample notices, or Sync again.",
    };
  }
}

const SAMPLE_NOTICES: Omit<NormalizedOpportunity, "sourceId" | "isSynthetic">[] =
  [
    {
      externalId: "SAMPLE-AE-001",
      title: "A/E Design Services — Community Clinic Renovation",
      agency: "Dept of Veterans Affairs",
      location: "Denver, CO",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 21 * 86400000).toISOString(),
      naics: ["541310"],
      psc: ["C1AA"],
      setAside: "Total Small Business",
      summary:
        "Indefinite-delivery A/E services for outpatient clinic renovations. SF 330 package expected.",
      noticeType: "Solicitation",
      solicitationNumber: "SAMPLE-36C-001",
      sourceUrl: null,
      estimatedValue: null,
    },
    {
      externalId: "SAMPLE-AE-002",
      title: "Civil Engineering — Campus Stormwater Improvements",
      agency: "General Services Administration",
      location: "Phoenix, AZ",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 28 * 86400000).toISOString(),
      naics: ["541330"],
      psc: ["C211"],
      setAside: null,
      summary:
        "Design stormwater and site civil packages for a federal campus. Past performance required.",
      noticeType: "Sources Sought",
      solicitationNumber: "SAMPLE-47Q-002",
      sourceUrl: null,
      estimatedValue: null,
    },
    {
      externalId: "SAMPLE-AE-003",
      title: "Architectural Services — Courthouse Accessibility Upgrades",
      agency: "U.S. Courts",
      location: "Seattle, WA",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      naics: ["541310", "541330"],
      psc: ["C1AA"],
      setAside: "SDVOSB",
      summary:
        "ADA accessibility design for public lobbies and courtrooms. Multi-discipline team preferred.",
      noticeType: "Presolicitation",
      solicitationNumber: "SAMPLE-USCA-003",
      sourceUrl: null,
      estimatedValue: null,
    },
    {
      externalId: "SAMPLE-AE-004",
      title: "MEP Engineering — Laboratory Fit-Out",
      agency: "National Institutes of Health",
      location: "Bethesda, MD",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 35 * 86400000).toISOString(),
      naics: ["541330"],
      psc: ["C1DA"],
      setAside: null,
      summary:
        "Mechanical, electrical, and plumbing design for a wet-lab fit-out. Commissioning support optional.",
      noticeType: "Solicitation",
      solicitationNumber: "SAMPLE-NIH-004",
      sourceUrl: null,
      estimatedValue: null,
    },
    {
      externalId: "SAMPLE-AE-005",
      title: "Landscape Architecture — Waterfront Park Concept",
      agency: "National Park Service",
      location: "Boston, MA",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 18 * 86400000).toISOString(),
      naics: ["541320"],
      psc: ["C211"],
      setAside: "Total Small Business",
      summary:
        "Concept through schematic design for a waterfront park. Public engagement workshops included.",
      noticeType: "Solicitation",
      solicitationNumber: "SAMPLE-NPS-005",
      sourceUrl: null,
      estimatedValue: null,
    },
    {
      externalId: "SAMPLE-AE-006",
      title: "Structural Engineering — Bridge Approach Assessment",
      agency: "Federal Highway Administration",
      location: "Austin, TX",
      postedAt: new Date().toISOString(),
      dueAt: new Date(Date.now() + 24 * 86400000).toISOString(),
      naics: ["541330"],
      psc: ["C1LB"],
      setAside: null,
      summary:
        "Assessment and repair recommendations for bridge approaches. Load rating experience preferred.",
      noticeType: "Sources Sought",
      solicitationNumber: "SAMPLE-FHWA-006",
      sourceUrl: null,
      estimatedValue: null,
    },
  ];

/**
 * Labeled synthetic notices for empty firms when SAM.gov is rate-limiting.
 * Never marked as live SAM — isSynthetic stays true.
 */
export async function loadSampleNotices(
  _prev: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  try {
    const session = await requireOrgSession();
    authorize(session, "content.edit");

    const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
    ensureDemoReady();
    reconcileDbSession(session);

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
    for (const sample of SAMPLE_NOTICES) {
      const item: NormalizedOpportunity = {
        ...sample,
        sourceId: "sam_gov",
        isSynthetic: true,
      };
      if (useNeon) {
        const result = await upsertNeonOpportunityForOrg(session.orgId, item, {
          stage: "new",
        });
        if (result.created) created += 1;
        if (result.duplicate) duplicates += 1;
      }
      const local = upsertOpportunityForOrg(session.orgId, item, {
        actorUserId: session.userId,
        stage: "new",
      });
      if (!useNeon) {
        if (local.created) created += 1;
        if (local.duplicate) duplicates += 1;
      }
    }

    revalidatePath("/opportunities");
    revalidatePath("/opportunities/discover");
    revalidatePath("/overview");

    return {
      ok: true,
      message: `Loaded ${created} sample notices (${duplicates} already present). Labeled demo — not live SAM.`,
    };
  } catch (err) {
    console.error(
      "[bidora] loadSampleNotices",
      err instanceof Error ? err.message : err,
    );
    return {
      error: "Could not load sample notices. Try again or use Enter demo workspace.",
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
