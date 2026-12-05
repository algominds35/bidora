import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium",
  {
    variants: {
      variant: {
        default: "bg-[var(--mint)] text-[var(--forest)]",
        mint: "bg-[var(--mint)] text-[var(--forest)]",
        outline: "border border-[var(--border)] text-[var(--muted)]",
        warn: "bg-amber-50 text-amber-800 border border-amber-200",
        danger: "bg-rose-50 text-rose-800 border border-rose-200",
        success: "bg-emerald-50 text-emerald-800 border border-emerald-200",
        muted: "bg-[var(--cloud)] text-[var(--muted)] border border-[var(--border)]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
