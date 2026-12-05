import { integrationStatus } from "@/lib/auth/config";

export function ConnectionBanner() {
  const status = integrationStatus();
  const missing: string[] = [];
  if (!status.supabase) missing.push("Supabase Auth");
  if (!status.stripe) missing.push("Stripe");
  if (!status.samGov) missing.push("SAM.gov");
  if (!status.ai) missing.push("AI extraction");

  if (missing.length === 0) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-300 bg-amber-100 px-5 py-2 text-xs text-amber-950"
    >
      <strong className="font-semibold">Setup needed:</strong>{" "}
      {missing.join(" · ")} credentials are not configured. Local Dev Auth +
      SQLite are active. Add keys in{" "}
      <code className="rounded bg-amber-200 px-1 text-amber-950">.env.local</code>{" "}
      when ready.
    </div>
  );
}
