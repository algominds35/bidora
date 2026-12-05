import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-xl border border-dashed border-[var(--forest)]/20 bg-white/50 px-6 py-10",
        className,
      )}
    >
      <h3 className="font-[family-name:var(--font-display)] text-lg text-[var(--charcoal)]">
        {title}
      </h3>
      <p className="max-w-md text-sm text-[var(--charcoal)]/65">{description}</p>
      {action}
    </div>
  );
}
