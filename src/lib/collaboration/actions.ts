"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { OPPORTUNITY_STAGES, STAGE_LABELS } from "@/lib/constants";
import { createNotification } from "@/lib/notifications/service";
import { db } from "@/lib/db";
import {
  auditLogs,
  opportunities,
  opportunityComments,
  opportunityTasks,
  orgMembers,
  pipelineStages,
  users,
} from "@/lib/db/schema";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

export async function ensureDefaultPipelineStages(orgId: string) {
  const existing = db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
  if (existing.length > 0) return existing;
  OPPORTUNITY_STAGES.forEach((key, i) => {
    db.insert(pipelineStages)
      .values({
        id: nanoid(),
        orgId,
        stageKey: key,
        label: STAGE_LABELS[key],
        sortOrder: i,
        isActive: true,
      })
      .run();
  });
  return db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
}

export async function updateStageLabel(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "org.manage");
  const stageId = String(formData.get("stageId") || "");
  const label = String(formData.get("label") || "").trim();
  if (!label) return { error: "Label required." };
  const row = db
    .select()
    .from(pipelineStages)
    .where(
      and(eq(pipelineStages.id, stageId), eq(pipelineStages.orgId, session.orgId!)),
    )
    .get();
  if (!row) return { error: "Stage not found." };
  db.update(pipelineStages)
    .set({ label })
    .where(eq(pipelineStages.id, stageId))
    .run();
  revalidatePath("/opportunities");
  revalidatePath("/settings");
  return { ok: true, message: "Stage label updated." };
}

export async function assignOpportunityOwner(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const opportunityId = String(formData.get("opportunityId") || "");
  const memberId = String(formData.get("memberId") || "") || null;

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId!),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  db.update(opportunities)
    .set({
      ownerMemberId: memberId,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(opportunities.id, opportunityId))
    .run();

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "opportunity.assigned",
      entityType: "opportunity",
      entityId: opportunityId,
      meta: JSON.stringify({ memberId }),
    })
    .run();

  if (memberId) {
    const member = db
      .select()
      .from(orgMembers)
      .where(eq(orgMembers.id, memberId))
      .get();
    if (member && member.userId !== session.userId) {
      createNotification({
        orgId: session.orgId!,
        userId: member.userId,
        kind: "assignment",
        title: `Assigned: ${opp.title}`,
        body: `${session.fullName} assigned you as owner.`,
        href: `/opportunities/${opportunityId}`,
        opportunityId,
      });
    }
  }

  revalidatePath(`/opportunities/${opportunityId}`);
  revalidatePath("/opportunities");
  return { ok: true, message: "Owner updated." };
}

export async function addOpportunityTask(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const opportunityId = String(formData.get("opportunityId") || "");
  const title = String(formData.get("title") || "").trim();
  if (!title) return { error: "Task title required." };

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId!),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  const assigneeMemberId = String(formData.get("assigneeMemberId") || "") || null;
  const dueAt = String(formData.get("dueAt") || "") || null;
  const id = nanoid();
  db.insert(opportunityTasks)
    .values({
      id,
      orgId: session.orgId!,
      opportunityId,
      title,
      status: "open",
      assigneeMemberId,
      dueAt,
      createdBy: session.userId,
    })
    .run();

  if (assigneeMemberId) {
    const member = db
      .select()
      .from(orgMembers)
      .where(eq(orgMembers.id, assigneeMemberId))
      .get();
    if (member) {
      createNotification({
        orgId: session.orgId!,
        userId: member.userId,
        kind: "task",
        title: `Task: ${title}`,
        body: `On “${opp.title}”`,
        href: `/opportunities/${opportunityId}?tab=collab`,
        opportunityId,
      });
    }
  }

  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true, message: "Task added." };
}

export async function toggleTaskDone(formData: FormData): Promise<void> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const taskId = String(formData.get("taskId") || "");
  const opportunityId = String(formData.get("opportunityId") || "");
  const task = db
    .select()
    .from(opportunityTasks)
    .where(
      and(
        eq(opportunityTasks.id, taskId),
        eq(opportunityTasks.orgId, session.orgId!),
      ),
    )
    .get();
  if (!task) return;
  const done = task.status !== "done";
  db.update(opportunityTasks)
    .set({
      status: done ? "done" : "open",
      completedAt: done ? new Date().toISOString() : null,
    })
    .where(eq(opportunityTasks.id, taskId))
    .run();
  revalidatePath(`/opportunities/${opportunityId}`);
}

export async function addOpportunityComment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const opportunityId = String(formData.get("opportunityId") || "");
  const body = String(formData.get("body") || "").trim();
  if (!body) return { error: "Comment required." };

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId!),
      ),
    )
    .get();
  if (!opp) return { error: "Opportunity not found." };

  db.insert(opportunityComments)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      opportunityId,
      authorUserId: session.userId,
      body,
    })
    .run();

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "opportunity.comment",
      entityType: "opportunity",
      entityId: opportunityId,
    })
    .run();

  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true, message: "Comment posted." };
}

export async function moveOpportunityStage(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "content.edit");
  const opportunityId = String(formData.get("opportunityId") || "");
  const stage = String(formData.get("stage") || "");
  if (!OPPORTUNITY_STAGES.includes(stage as (typeof OPPORTUNITY_STAGES)[number])) {
    return { error: "Invalid stage." };
  }
  db.update(opportunities)
    .set({ stage, updatedAt: new Date().toISOString() })
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId!),
      ),
    )
    .run();
  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "opportunity.stage",
      entityType: "opportunity",
      entityId: opportunityId,
      meta: JSON.stringify({ stage }),
    })
    .run();
  revalidatePath("/opportunities");
  revalidatePath(`/opportunities/${opportunityId}`);
  return { ok: true };
}

/** Used by Kanban drop handlers via form */
export async function moveOpportunityStageForm(formData: FormData): Promise<void> {
  await moveOpportunityStage({}, formData);
}

void users;
