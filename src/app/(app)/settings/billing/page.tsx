import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { stripeConfigured } from "@/lib/auth/config";
import { PLANS, resolveStripePriceId } from "@/lib/billing/plans";
import { BillingActions } from "@/components/billing/billing-actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const sub = db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.orgId, session.orgId))
    .get();

  const connected = stripeConfigured();
  const sp = await searchParams;

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Billing
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Stripe Checkout + Customer Portal when keys are present — otherwise
          honest setup state only.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings">
          Team
        </Link>
        <Link
          className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]"
          href="/settings/billing"
        >
          Billing
        </Link>
        <Link
          className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8"
          href="/settings/integrations"
        >
          Integrations
        </Link>
      </div>

      {sp.checkout === "success" ? (
        <Badge variant="mint">Checkout returned success — webhook will sync status when configured.</Badge>
      ) : null}
      {sp.checkout === "cancel" ? (
        <Badge variant="warn">Checkout canceled — no charge created by Bidora.</Badge>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Connection</CardTitle>
          <CardDescription>Real Stripe credential check</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {connected ? (
            <Badge variant="mint">Stripe keys present</Badge>
          ) : (
            <Badge variant="warn">Stripe not connected</Badge>
          )}
          <p className="text-[var(--charcoal)]/65">
            Required: STRIPE_SECRET_KEY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
            STRIPE_WEBHOOK_SECRET, and per-plan price IDs (STRIPE_PRICE_STARTER /
            PRO / ENTERPRISE or legacy STRIPE_PRICE_ID).
          </p>
          <p>
            Webhook endpoint:{" "}
            <code className="text-xs">/api/stripe/webhook</code>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Current plan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Status: <Badge variant="muted">{sub?.status || "none"}</Badge>
          </p>
          <p>
            Plan key: <Badge variant="outline">{sub?.planKey || "starter"}</Badge>
          </p>
          <p>Seats: {sub?.seatQuantity ?? "—"}</p>
          <p>
            Period end:{" "}
            {sub?.currentPeriodEnd
              ? new Date(sub.currentPeriodEnd).toLocaleString("en-US", {
                  timeZone: "Europe/Paris",
                })
              : "—"}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => {
          const priceId = resolveStripePriceId(plan.key);
          return (
            <Card key={plan.key}>
              <CardHeader>
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <CardDescription>
                  {plan.monthlyUsd == null
                    ? "Custom pricing"
                    : `$${plan.monthlyUsd}/mo list`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <ul className="space-y-1 text-[var(--charcoal)]/70">
                  {plan.highlights.map((h) => (
                    <li key={h}>· {h}</li>
                  ))}
                </ul>
                <p className="text-xs text-[var(--charcoal)]/50">
                  Price ID:{" "}
                  {priceId ? (
                    <Badge variant="mint">configured</Badge>
                  ) : (
                    <Badge variant="warn">missing</Badge>
                  )}
                </p>
                <BillingActions
                  plan={plan.key}
                  stripeReady={connected && Boolean(priceId)}
                  portalReady={connected}
                />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
