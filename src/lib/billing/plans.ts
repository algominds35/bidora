/**
 * Configurable Bidora pricing tiers.
 * Stripe price IDs come from env — never invent live charges without keys.
 */
export type PlanKey = "starter" | "pro" | "enterprise";

export type PlanDef = {
  key: PlanKey;
  name: string;
  monthlyUsd: number | null; // null = custom
  seatsIncluded: number;
  highlights: string[];
  envPriceId: string;
};

export const PLANS: PlanDef[] = [
  {
    key: "starter",
    name: "Starter",
    monthlyUsd: 199,
    seatsIncluded: 5,
    highlights: [
      "Discover government opportunities",
      "Project & people library",
      "SF 330 draft preparation & export",
      "Email support",
    ],
    envPriceId: "STRIPE_PRICE_STARTER",
  },
  {
    key: "pro",
    name: "Pro",
    monthlyUsd: 499,
    seatsIncluded: 15,
    highlights: [
      "Everything in Starter",
      "Bidora Intelligence qualification",
      "Compliance review + Go/No-Go",
      "Priority support",
    ],
    envPriceId: "STRIPE_PRICE_PRO",
  },
  {
    key: "enterprise",
    name: "Enterprise",
    monthlyUsd: null,
    seatsIncluded: 50,
    highlights: [
      "Everything in Pro",
      "SSO / custom roles",
      "Dedicated onboarding",
      "Custom connectors",
    ],
    envPriceId: "STRIPE_PRICE_ENTERPRISE",
  },
];

export function resolveStripePriceId(plan: PlanKey): string | null {
  const def = PLANS.find((p) => p.key === plan);
  if (!def) return null;
  const specific = process.env[def.envPriceId]?.trim();
  if (specific) return specific;
  // Legacy single price falls back for Starter only
  if (plan === "starter") {
    return process.env.STRIPE_PRICE_ID?.trim() || null;
  }
  return null;
}
