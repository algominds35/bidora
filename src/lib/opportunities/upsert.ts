import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { opportunities, opportunityEvents, auditLogs } from "@/lib/db/schema";
import type { NormalizedOpportunity } from "@/lib/integrations/procurement/types";

export type UpsertResult = {
  id: string;
  created: boolean;
  updated: boolean;
  duplicate: boolean;
  amendmentLinked: boolean;
};

/** Org-scoped upsert with duplicate detection on (org, source, externalId). */
export function upsertOpportunityForOrg(
  orgId: string,
  item: NormalizedOpportunity,
  opts?: { actorUserId?: string; stage?: string },
): UpsertResult {
  if (item.isSynthetic === false && item.sourceId === "sam_gov") {
    // live path — never mark synthetic
  }

  const existing = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.orgId, orgId),
        eq(opportunities.sourceId, item.sourceId),
        eq(opportunities.externalId, item.externalId),
      ),
    )
    .get();

  const now = new Date().toISOString();
  const payload = {
    title: item.title,
    agency: item.agency ?? null,
    location: item.location ?? null,
    postedAt: item.postedAt ?? null,
    dueAt: item.dueAt ?? null,
    naics: JSON.stringify(item.naics ?? []),
    psc: JSON.stringify(item.psc ?? []),
    setAside: item.setAside ?? null,
    estimatedValue: item.estimatedValue ?? null,
    summary: item.summary ?? null,
    noticeType: item.noticeType ?? null,
    solicitationNumber: item.solicitationNumber ?? null,
    sourceUrl: item.sourceUrl ?? null,
    isSynthetic: Boolean(item.isSynthetic),
    amendmentOfExternalId: item.amendmentOfExternalId ?? null,
    rawMetadata: item.rawMetadata ? JSON.stringify(item.rawMetadata) : null,
    updatedAt: now,
  };

  if (existing) {
    db.update(opportunities)
      .set(payload)
      .where(eq(opportunities.id, existing.id))
      .run();

    let amendmentLinked = false;
    if (
      item.amendmentOfExternalId &&
      item.amendmentOfExternalId !== existing.amendmentOfExternalId
    ) {
      amendmentLinked = true;
      db.insert(opportunityEvents)
        .values({
          id: nanoid(),
          orgId,
          opportunityId: existing.id,
          eventType: "amendment",
          title: "Amendment detected",
          body: `Linked to prior notice ${item.amendmentOfExternalId}`,
          occurredAt: now,
          sourceUrl: item.sourceUrl ?? null,
        })
        .run();
    } else if (item.dueAt && item.dueAt !== existing.dueAt) {
      db.insert(opportunityEvents)
        .values({
          id: nanoid(),
          orgId,
          opportunityId: existing.id,
          eventType: "deadline_change",
          title: "Deadline updated",
          body: `Due date changed to ${item.dueAt}`,
          occurredAt: now,
          sourceUrl: item.sourceUrl ?? null,
        })
        .run();
    }

    return {
      id: existing.id,
      created: false,
      updated: true,
      duplicate: true,
      amendmentLinked,
    };
  }

  const id = nanoid();
  db.insert(opportunities)
    .values({
      id,
      orgId,
      sourceId: item.sourceId,
      externalId: item.externalId,
      stage: opts?.stage ?? "new",
      savedAt: now,
      ...payload,
    })
    .run();

  if (item.amendmentOfExternalId) {
    db.insert(opportunityEvents)
      .values({
        id: nanoid(),
        orgId,
        opportunityId: id,
        eventType: "amendment",
        title: "Amendment notice",
        body: `Amendment of ${item.amendmentOfExternalId}`,
        occurredAt: now,
        sourceUrl: item.sourceUrl ?? null,
      })
      .run();
  }

  if (opts?.actorUserId) {
    try {
      db.insert(auditLogs)
        .values({
          id: nanoid(),
          orgId,
          actorUserId: opts.actorUserId,
          action: "opportunity.upsert",
          entityType: "opportunity",
          entityId: id,
          meta: JSON.stringify({
            sourceId: item.sourceId,
            externalId: item.externalId,
            isSynthetic: item.isSynthetic,
          }),
        })
        .run();
    } catch {
      // Audit is best-effort — missing user row on /tmp must not block upsert.
    }
  }

  return {
    id,
    created: true,
    updated: false,
    duplicate: false,
    amendmentLinked: Boolean(item.amendmentOfExternalId),
  };
}
