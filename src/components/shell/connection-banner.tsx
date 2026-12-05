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
      className="border-b border-[var(--border)] bg-[var(--cloud)] px-4 py-1.5 text-[12px] text-[var(--muted)]"
    >
      <span className="font-medium text-[var(--charcoal)]">Setup:</span>{" "}
      {missing.join(" · ")} not configured. Local Dev Auth + SQLite active.
    </div>
  );
}
