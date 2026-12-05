import { NextRequest, NextResponse } from "next/server";
import {
  applyStripeSubscriptionEvent,
  verifyStripeWebhookSignature,
} from "@/lib/billing/stripe";
import { stripeConfigured } from "@/lib/auth/config";

export async function POST(req: NextRequest) {
  if (!stripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET?.trim()) {
    return NextResponse.json(
      {
        error:
          "Stripe webhook not configured. Set STRIPE_SECRET_KEY, publishable key, and STRIPE_WEBHOOK_SECRET.",
      },
      { status: 503 },
    );
  }

  const payload = await req.text();
  const sig = req.headers.get("stripe-signature");
  const verified = verifyStripeWebhookSignature(payload, sig);
  if (!verified.ok) {
    return NextResponse.json({ error: verified.error }, { status: 400 });
  }

  let event: {
    type: string;
    data: { object: Record<string, unknown> };
  };
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.deleted"
  ) {
    const obj = event.data.object;
    const meta = (obj.metadata || {}) as Record<string, string>;
    const orgId = meta.org_id;
    if (orgId && typeof obj.id === "string") {
      const items = obj.items as
        | { data?: Array<{ price?: { id?: string }; quantity?: number }> }
        | undefined;
      const priceId = items?.data?.[0]?.price?.id;
      const periodEnd =
        typeof obj.current_period_end === "number"
          ? new Date(obj.current_period_end * 1000).toISOString()
          : null;
      applyStripeSubscriptionEvent({
        orgId,
        stripeSubscriptionId: obj.id,
        status:
          event.type === "customer.subscription.deleted"
            ? "canceled"
            : String(obj.status || "active"),
        priceId,
        planKey: meta.plan_key || null,
        seatQuantity: items?.data?.[0]?.quantity,
        currentPeriodEnd: periodEnd,
      });
    }
  }

  if (event.type === "checkout.session.completed") {
    const obj = event.data.object;
    const meta = (obj.metadata || {}) as Record<string, string>;
    const orgId = meta.org_id;
    if (orgId && typeof obj.subscription === "string") {
      applyStripeSubscriptionEvent({
        orgId,
        stripeSubscriptionId: obj.subscription,
        status: "active",
        planKey: meta.plan_key || "starter",
        priceId: null,
      });
    }
  }

  return NextResponse.json({ received: true });
}
