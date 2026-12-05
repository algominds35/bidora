"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth/session";
import {
  markAllNotificationsRead,
  markNotificationRead,
  syncAmendmentNotifications,
} from "@/lib/notifications/service";

export type ActionState = { error?: string; ok?: boolean; message?: string };

export async function markOneRead(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session?.orgId) return;
  const id = String(formData.get("id") || "");
  markNotificationRead(id, session.userId);
  revalidatePath("/notifications");
}

export async function markAllRead(): Promise<void> {
  const session = await getSession();
  if (!session?.orgId) return;
  markAllNotificationsRead(session.orgId, session.userId);
  revalidatePath("/notifications");
}

export async function refreshAmendmentMonitoring(
  _formData?: FormData,
): Promise<void> {
  void _formData;
  const session = await getSession();
  if (!session?.orgId) return;
  syncAmendmentNotifications(session.orgId);
  revalidatePath("/notifications");
  revalidatePath("/opportunities");
}
