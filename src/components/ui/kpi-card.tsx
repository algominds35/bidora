import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--mint)]/45 text-[var(--forest)]">
        <Icon size={14} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium leading-none text-[var(--muted)]">
          {label}
        </p>
        <p className="mt-1 truncate text-[15px] font-semibold leading-none tabular-nums tracking-tight text-[var(--charcoal)]">
          {value}
        </p>
        {hint ? (
          <p className="mt-1 truncate text-[10px] leading-none text-[var(--muted)]">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function InsightCard({
  title,
  count,
  description,
  href,
  icon: Icon,
  tone = "green",
  demo,
}: {
  title: string;
  count: number | string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone?: "green" | "blue" | "amber" | "rose" | "violet";
  demo?: boolean;
}) {
  const tones = {
    green: "bg-[var(--mint)]/60 text-[var(--forest)]",
    blue: "bg-sky-100 text-sky-800",
    amber: "bg-amber-100 text-amber-900",
    rose: "bg-rose-100 text-rose-800",
    violet: "bg-violet-100 text-violet-800",
  };
  return (
    <a
      href={href}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 transition-colors hover:border-[var(--forest)]/25",
      )}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
          tones[tone],
        )}
      >
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-semibold text-[var(--charcoal)]">
            {title}
          </p>
          <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[var(--forest)]">
            {count}
          </span>
        </div>
        <p className="truncate text-[12px] text-[var(--muted)]">{description}</p>
        {demo ? (
          <span className="mt-1 inline-flex rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
            Synthetic Demo
          </span>
        ) : null}
      </div>
      <span className="text-[var(--muted)]">›</span>
    </a>
  );
}
