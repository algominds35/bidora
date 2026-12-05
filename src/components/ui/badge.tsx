import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "bg-[var(--forest)]/10 text-[var(--forest)]",
        mint: "bg-[var(--mint)]/40 text-[var(--forest)]",
        outline: "border border-[var(--forest)]/20 text-[var(--charcoal)]",
        warn: "bg-amber-100 text-amber-900",
        muted: "bg-[var(--charcoal)]/8 text-[var(--charcoal)]/70",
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
