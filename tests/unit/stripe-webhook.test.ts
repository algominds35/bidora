import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { verifyStripeWebhookSignature } from "@/lib/billing/stripe";

function sign(payload: string, secret: string, t = Math.floor(Date.now() / 1000)) {
  const v1 = crypto
    .createHmac("sha256", secret)
    .update(`${t}.${payload}`)
    .digest("hex");
  return { header: `t=${t},v1=${v1}`, t, v1 };
}

describe("verifyStripeWebhookSignature", () => {
  afterEach(() => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("rejects when webhook secret is not configured", () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const result = verifyStripeWebhookSignature("{}", "t=1,v1=abc");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/STRIPE_WEBHOOK_SECRET/);
  });

  it("rejects missing signature header", () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const result = verifyStripeWebhookSignature("{}", null);
    expect(result.ok).toBe(false);
  });

  it("accepts a valid HMAC signature when configured", () => {
    const secret = "whsec_test_secret";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const payload = JSON.stringify({ type: "checkout.session.completed" });
    const { header } = sign(payload, secret);
    expect(verifyStripeWebhookSignature(payload, header)).toEqual({ ok: true });
  });

  it("rejects tampered payloads", () => {
    const secret = "whsec_test_secret";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const payload = JSON.stringify({ type: "customer.subscription.updated" });
    const { header } = sign(payload, secret);
    const result = verifyStripeWebhookSignature(
      JSON.stringify({ type: "tampered" }),
      header,
    );
    expect(result.ok).toBe(false);
  });
});
