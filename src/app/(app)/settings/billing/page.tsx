import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { stripeConfigured } from "@/lib/auth/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export default async function BillingPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const sub = db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.orgId, session.orgId))
    .get();

  const connected = stripeConfigured();

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Billing
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Stripe Checkout + Customer Portal (blocked without credentials).
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings">
          Firm
        </Link>
        <Link className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]" href="/settings/billing">
          Billing
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/integrations">
          Integrations
        </Link>
      </div>

      {!connected ? (
        <EmptyState
          title="Stripe not connected"
          description="Add STRIPE_SECRET_KEY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, STRIPE_PRICE_ID, and STRIPE_WEBHOOK_SECRET to enable Checkout and Customer Portal. Local trial status is stored in the database meanwhile."
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Current plan</CardTitle>
          <CardDescription>Org subscription row</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Status: <Badge variant="muted">{sub?.status || "none"}</Badge>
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
          <p className="text-xs text-[var(--charcoal)]/55">
            Checkout / Portal buttons stay disabled until Stripe keys are present — no fake
            pay actions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
