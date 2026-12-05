"use server";

import { redirect } from "next/navigation";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import {
  createBillingPortalSession,
  createCheckoutSession,
} from "@/lib/billing/stripe";
import type { PlanKey } from "@/lib/billing/plans";

export type ActionState = { error?: string; ok?: boolean; message?: string };

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

export async function startCheckout(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  authorize(session, "billing.manage");
  const plan = String(formData.get("plan") || "starter") as PlanKey;
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://127.0.0.1:3000";

  const result = await createCheckoutSession({
    orgId: session.orgId!,
    plan,
    customerEmail: session.email,
    successUrl: `${origin}/settings/billing?checkout=success`,
    cancelUrl: `${origin}/settings/billing?checkout=cancel`,
  });

  if (!result.ok) return { error: result.error };
  redirect(result.url);
}

export async function openBillingPortal(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  void formData;
  const session = await requireSession();
  authorize(session, "billing.manage");
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://127.0.0.1:3000";
  const result = await createBillingPortalSession({
    orgId: session.orgId!,
    returnUrl: `${origin}/settings/billing`,
  });
  if (!result.ok) return { error: result.error };
  redirect(result.url);
}
