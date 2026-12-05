"use client";

import { useActionState } from "react";
import {
  openBillingPortal,
  startCheckout,
  type ActionState,
} from "@/lib/billing/actions";
import type { PlanKey } from "@/lib/billing/plans";
import { Button } from "@/components/ui/button";

const initial: ActionState = {};

export function BillingActions({
  plan,
  stripeReady,
  portalReady,
}: {
  plan: PlanKey;
  stripeReady: boolean;
  portalReady: boolean;
}) {
  const [checkoutState, checkoutAction, checkoutPending] = useActionState(
    startCheckout,
    initial,
  );
  const [portalState, portalAction, portalPending] = useActionState(
    openBillingPortal,
    initial,
  );

  return (
    <div className="space-y-2">
      <form action={checkoutAction}>
        <input type="hidden" name="plan" value={plan} />
        <Button
          type="submit"
          className="w-full"
          disabled={!stripeReady || checkoutPending || plan === "enterprise"}
          title={
            !stripeReady
              ? "Stripe keys / price ID required"
              : plan === "enterprise"
                ? "Enterprise is custom — contact sales"
                : undefined
          }
        >
          {plan === "enterprise"
            ? "Contact for Enterprise"
            : checkoutPending
              ? "Redirecting…"
              : stripeReady
                ? "Checkout with Stripe"
                : "Checkout unavailable"}
        </Button>
      </form>
      {plan === "starter" ? (
        <form action={portalAction}>
          <Button
            type="submit"
            variant="outline"
            className="w-full"
            disabled={!portalReady || portalPending}
          >
            {portalPending ? "Opening…" : "Customer Portal"}
          </Button>
        </form>
      ) : null}
      {checkoutState.error ? (
        <p className="text-xs text-red-700">{checkoutState.error}</p>
      ) : null}
      {portalState.error ? (
        <p className="text-xs text-red-700">{portalState.error}</p>
      ) : null}
    </div>
  );
}
