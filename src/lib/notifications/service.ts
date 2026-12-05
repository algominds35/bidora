import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import {
  notifications,
  opportunityEvents,
  opportunities,
  orgMembers,
} from "@/lib/db/schema";

export function createNotification(opts: {
  orgId: string;
  userId: string;
  kind: string;
  title: string;
  body?: string;
  href?: string;
  opportunityId?: string;
}) {
  const id = nanoid();
  db.insert(notifications)
    .values({
      id,
      orgId: opts.orgId,
      userId: opts.userId,
      kind: opts.kind,
      title: opts.title,
      body: opts.body || null,
      href: opts.href || null,
      opportunityId: opts.opportunityId || null,
    })
    .run();
  return id;
}

export function listNotifications(orgId: string, userId: string, limit = 40) {
  return db
    .select()
    .from(notifications)
    .where(and(eq(notifications.orgId, orgId), eq(notifications.userId, userId)))
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
    .all();
}

export function unreadNotificationCount(orgId: string, userId: string) {
  return (
    db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(
        and(
          eq(notifications.orgId, orgId),
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
        ),
      )
      .get()?.count || 0
  );
}

export function markNotificationRead(id: string, userId: string) {
  db.update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .run();
}

export function markAllNotificationsRead(orgId: string, userId: string) {
  db.update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(
        eq(notifications.orgId, orgId),
        eq(notifications.userId, userId),
        isNull(notifications.readAt),
      ),
    )
    .run();
}

/**
 * Scan opportunity amendment/deadline events and fan out in-app notifications.
 * Honest state: does not invent portal sync — only events already in DB.
 */
export function syncAmendmentNotifications(orgId: string) {
  const members = db
    .select()
    .from(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.status, "active")))
    .all();

  const events = db
    .select({
      event: opportunityEvents,
      opportunity: opportunities,
    })
    .from(opportunityEvents)
    .innerJoin(
      opportunities,
      eq(opportunityEvents.opportunityId, opportunities.id),
    )
    .where(eq(opportunityEvents.orgId, orgId))
    .orderBy(desc(opportunityEvents.occurredAt))
    .limit(50)
    .all()
    .filter(
      (r) =>
        r.event.eventType === "amendment" ||
        r.event.eventType === "deadline" ||
        r.event.eventType === "addendum",
    );

  let created = 0;
  for (const { event, opportunity } of events) {
    for (const m of members) {
      const existing = db
        .select()
        .from(notifications)
        .where(
          and(
            eq(notifications.orgId, orgId),
            eq(notifications.userId, m.userId),
            eq(notifications.kind, "amendment"),
            eq(notifications.opportunityId, opportunity.id),
            eq(notifications.title, event.title),
          ),
        )
        .get();
      if (existing) continue;
      createNotification({
        orgId,
        userId: m.userId,
        kind: "amendment",
        title: event.title,
        body: `${event.eventType} on “${opportunity.title}”: ${event.body || "See Updates tab."}${opportunity.isSynthetic ? " [SYNTHETIC DEMO]" : ""}`,
        href: `/opportunities/${opportunity.id}?tab=events`,
        opportunityId: opportunity.id,
      });
      created += 1;
    }
  }
  return { scanned: events.length, created };
}
