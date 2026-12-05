import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ScoreKind = "fit" | "match";

export function scoreTone(score: number | null | undefined): "green" | "amber" | "red" | "muted" {
  if (score == null || Number.isNaN(score)) return "muted";
  if (score >= 70) return "green";
  if (score >= 50) return "amber";
  return "red";
}

const TONE_CLASS = {
  green: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  amber: "bg-amber-50 text-amber-900 border border-amber-200",
  red: "bg-rose-50 text-rose-800 border border-rose-200",
  muted: "bg-[var(--cloud)] text-[var(--muted)] border border-[var(--border)]",
} as const;

/**
 * Fit = stored library/project matching score on the opportunity record.
 * Match = Discover profile/filter keyword score (only meaningful with filters).
 */
export function ScoreBadge({
  score,
  kind = "fit",
  className,
  showLabel = true,
}: {
  score: number | null | undefined;
  kind?: ScoreKind;
  className?: string;
  showLabel?: boolean;
}) {
  if (score == null) {
    return (
      <Badge variant="muted" className={className}>
        No {kind === "match" ? "match" : "fit"} score
      </Badge>
    );
  }
  const tone = scoreTone(score);
  const label = kind === "match" ? "Match" : "Fit";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
        TONE_CLASS[tone],
        className,
      )}
      title={
        kind === "match"
          ? "Profile/filter match score (0–100). Distinct from stored Fit."
          : "Stored fit score from library matching (0–100)."
      }
    >
      {showLabel ? `${label} ` : null}
      {Math.round(score)}%
    </span>
  );
}

export function EligibilityFailBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800",
        className,
      )}
      title="Mandatory eligibility failures or missing evidence"
    >
      {count} eligibility block{count === 1 ? "" : "s"}
    </span>
  );
}
