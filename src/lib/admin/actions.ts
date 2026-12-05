"use server";

import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { ROLES, type Role } from "@/lib/constants";
import { sendTransactionalEmail } from "@/lib/email/adapter";
import { createNotification } from "@/lib/notifications/service";
import { db } from "@/lib/db";
import { auditLogs, orgInvites, orgMembers, users } from "@/lib/db/schema";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

export async function inviteTeamMember(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "members.invite");

  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const role = String(formData.get("role") || "contributor") as Role;
  if (!email || !email.includes("@")) return { error: "Valid email required." };
  if (!ROLES.includes(role) || role === "owner") {
    return { error: "Choose a valid non-owner role." };
  }

  const token = randomBytes(24).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const inviteId = nanoid();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.insert(orgInvites)
    .values({
      id: inviteId,
      orgId: session.orgId!,
      email,
      role,
      tokenHash,
      expiresAt,
    })
    .run();

  const emailResult = await sendTransactionalEmail({
    orgId: session.orgId!,
    toEmail: email,
    subject: `You’re invited to ${session.orgName} on Bidora`,
    body: [
      `${session.fullName} invited you to join ${session.orgName} as ${role}.`,
      "",
      `Accept invite (local): /signup?invite=${inviteId}&token=${token}`,
      "",
      "If email delivery is blocked, share this link manually — Bidora does not fake send status.",
    ].join("\n"),
  });

  // Notify inviting admins in-app
  createNotification({
    orgId: session.orgId!,
    userId: session.userId,
    kind: "invite",
    title: `Invite sent to ${email}`,
    body: `Role ${role}. Email status: ${emailResult.status}${emailResult.error ? ` (${emailResult.error})` : ""}`,
    href: "/settings",
  });

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "member.invited",
      entityType: "org_invite",
      entityId: inviteId,
      meta: JSON.stringify({ email, role, emailStatus: emailResult.status }),
    })
    .run();

  revalidatePath("/settings");
  return {
    ok: true,
    message:
      emailResult.status === "sent"
        ? `Invite emailed to ${email}.`
        : `Invite recorded for ${email}. Email ${emailResult.status}${emailResult.error ? `: ${emailResult.error}` : ""}. Share the signup link manually if needed.`,
  };
}

export async function updateMemberRole(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "members.invite");
  const memberId = String(formData.get("memberId") || "");
  const role = String(formData.get("role") || "") as Role;
  if (!ROLES.includes(role)) return { error: "Invalid role." };

  const member = db
    .select()
    .from(orgMembers)
    .where(
      and(eq(orgMembers.id, memberId), eq(orgMembers.orgId, session.orgId!)),
    )
    .get();
  if (!member) return { error: "Member not found." };
  if (member.role === "owner" && role !== "owner") {
    return { error: "Cannot demote the org owner here." };
  }

  db.update(orgMembers)
    .set({ role })
    .where(eq(orgMembers.id, memberId))
    .run();

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      actorUserId: session.userId,
      action: "member.role_updated",
      entityType: "org_member",
      entityId: memberId,
      meta: JSON.stringify({ role }),
    })
    .run();

  revalidatePath("/settings");
  return { ok: true, message: "Role updated." };
}

void users;
void orgInvites;
