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
      className="border-b border-[var(--forest)]/8 bg-[var(--forest)]/[0.03] px-5 py-2 text-xs text-[var(--charcoal)]/70"
    >
      <strong className="font-semibold text-[var(--forest)]">Setup:</strong>{" "}
      {missing.join(" · ")} not configured yet. Local Dev Auth + SQLite are
      active — fine for demos.
    </div>
  );
}
