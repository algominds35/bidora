import { UsFlag } from "@/components/ui/us-flag";
import { cn } from "@/lib/utils";

const US_SOURCES = new Set([
  "sam_gov",
  "sam.gov",
  "gsa",
  "fpds",
  "usaspending",
]);

export function isUsProcurementSource(sourceId: string | null | undefined) {
  if (!sourceId) return false;
  const key = sourceId.trim().toLowerCase();
  if (US_SOURCES.has(key)) return true;
  return key.includes("sam") || key.includes("federal");
}

export function formatSourceLabel(sourceId: string | null | undefined) {
  if (!sourceId) return "Source";
  if (sourceId === "sam_gov") return "SAM.gov";
  if (sourceId === "manual") return "Manual";
  return sourceId;
}

export function SourceLabel({
  sourceId,
  externalId,
  className,
  compact,
}: {
  sourceId: string | null | undefined;
  externalId?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const label = formatSourceLabel(sourceId);
  const showFlag = isUsProcurementSource(sourceId);
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 truncate",
        compact ? "text-[10px] uppercase tracking-[0.05em]" : "text-[12px]",
        className,
      )}
    >
      {showFlag ? <UsFlag /> : null}
      <span className="truncate font-medium">
        {label}
        {externalId ? ` · ${externalId}` : ""}
      </span>
    </span>
  );
}
