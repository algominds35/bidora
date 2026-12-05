import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { stripeConfigured } from "@/lib/auth/config";
import { resolveStripePriceId, type PlanKey } from "@/lib/billing/plans";
import { db } from "@/lib/db";
import { orgs, subscriptions } from "@/lib/db/schema";

export type StripeActionResult =
  | { ok: true; url: string }
  | { ok: false; error: string; reason: "not_configured" | "missing_price" | "api_error" };

/**
 * Create Checkout Session when Stripe keys + price ID present.
 * Never fakes a successful payment.
 */
export async function createCheckoutSession(opts: {
  orgId: string;
  plan: PlanKey;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<StripeActionResult> {
  if (!stripeConfigured()) {
    return {
      ok: false,
      reason: "not_configured",
      error:
        "Stripe is not connected. Set STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY.",
    };
  }
  const priceId = resolveStripePriceId(opts.plan);
  if (!priceId) {
    return {
      ok: false,
      reason: "missing_price",
      error: `No Stripe price ID for plan “${opts.plan}”. Set ${opts.plan === "starter" ? "STRIPE_PRICE_ID or STRIPE_PRICE_STARTER" : `STRIPE_PRICE_${opts.plan.toUpperCase()}`}.`,
    };
  }

  const secret = process.env.STRIPE_SECRET_KEY!.trim();
  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  let customerId = org?.stripeCustomerId || undefined;

  try {
    if (!customerId) {
      const custRes = await fetch("https://api.stripe.com/v1/customers", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          email: opts.customerEmail,
          name: org?.name || "Bidora customer",
          "metadata[org_id]": opts.orgId,
        }),
      });
      const cust = (await custRes.json()) as { id?: string; error?: { message?: string } };
      if (!custRes.ok || !cust.id) {
        return {
          ok: false,
          reason: "api_error",
          error: cust.error?.message || "Stripe customer create failed",
        };
      }
      customerId = cust.id;
      db.update(orgs)
        .set({ stripeCustomerId: customerId, updatedAt: new Date().toISOString() })
        .where(eq(orgs.id, opts.orgId))
        .run();
    }

    const sessionRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        mode: "subscription",
        customer: customerId,
        success_url: opts.successUrl,
        cancel_url: opts.cancelUrl,
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        "metadata[org_id]": opts.orgId,
        "metadata[plan_key]": opts.plan,
        "subscription_data[metadata][org_id]": opts.orgId,
        "subscription_data[metadata][plan_key]": opts.plan,
      }),
    });
    const session = (await sessionRes.json()) as {
      url?: string;
      error?: { message?: string };
    };
    if (!sessionRes.ok || !session.url) {
      return {
        ok: false,
        reason: "api_error",
        error: session.error?.message || "Checkout session failed",
      };
    }
    return { ok: true, url: session.url };
  } catch (e) {
    return {
      ok: false,
      reason: "api_error",
      error: e instanceof Error ? e.message : "Stripe request failed",
    };
  }
}

export async function createBillingPortalSession(opts: {
  orgId: string;
  returnUrl: string;
}): Promise<StripeActionResult> {
  if (!stripeConfigured()) {
    return {
      ok: false,
      reason: "not_configured",
      error: "Stripe is not connected — Customer Portal unavailable.",
    };
  }
  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  if (!org?.stripeCustomerId) {
    return {
      ok: false,
      reason: "api_error",
      error: "No Stripe customer on this org yet. Start Checkout first.",
    };
  }
  const secret = process.env.STRIPE_SECRET_KEY!.trim();
  try {
    const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        customer: org.stripeCustomerId,
        return_url: opts.returnUrl,
      }),
    });
    const data = (await res.json()) as { url?: string; error?: { message?: string } };
    if (!res.ok || !data.url) {
      return {
        ok: false,
        reason: "api_error",
        error: data.error?.message || "Portal session failed",
      };
    }
    return { ok: true, url: data.url };
  } catch (e) {
    return {
      ok: false,
      reason: "api_error",
      error: e instanceof Error ? e.message : "Stripe portal failed",
    };
  }
}

/** Apply verified Stripe webhook events to local subscription row. */
export function applyStripeSubscriptionEvent(opts: {
  orgId: string;
  stripeSubscriptionId: string;
  status: string;
  priceId?: string | null;
  planKey?: string | null;
  seatQuantity?: number;
  currentPeriodEnd?: string | null;
}) {
  const existing = db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.orgId, opts.orgId))
    .get();
  const values = {
    stripeSubscriptionId: opts.stripeSubscriptionId,
    status: opts.status,
    priceId: opts.priceId || null,
    planKey: opts.planKey || existing?.planKey || "starter",
    seatQuantity: opts.seatQuantity ?? existing?.seatQuantity ?? 5,
    currentPeriodEnd: opts.currentPeriodEnd || null,
  };
  if (existing) {
    db.update(subscriptions).set(values).where(eq(subscriptions.orgId, opts.orgId)).run();
  } else {
    db.insert(subscriptions)
      .values({ orgId: opts.orgId, ...values })
      .run();
  }
  db.update(orgs)
    .set({ planStatus: opts.status, updatedAt: new Date().toISOString() })
    .where(eq(orgs.id, opts.orgId))
    .run();
}

export function verifyStripeWebhookSignature(
  payload: string,
  signatureHeader: string | null,
): { ok: true } | { ok: false; error: string } {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return { ok: false, error: "STRIPE_WEBHOOK_SECRET not set" };
  }
  if (!signatureHeader) {
    return { ok: false, error: "Missing Stripe-Signature header" };
  }
  // Minimal HMAC verification (Stripe signed payload)
  // Format: t=timestamp,v1=signature
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k, v];
    }),
  );
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1) return { ok: false, error: "Malformed Stripe-Signature" };

  const signed = crypto
    .createHmac("sha256", secret)
    .update(`${t}.${payload}`)
    .digest("hex");
  const a = Buffer.from(signed);
  const b = Buffer.from(v1);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: "Invalid webhook signature" };
  }
  return { ok: true };
}
