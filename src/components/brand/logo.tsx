import Link from "next/link";
import { BRAND } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function BidoraLogo({
  href = "/",
  className,
  showTagline = false,
  size = "md",
}: {
  href?: string;
  className?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg" | "hero";
}) {
  const sizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-3xl",
    hero: "text-5xl md:text-6xl",
  };

  return (
    <Link href={href} className={cn("group inline-flex flex-col", className)}>
      <span
        className={cn(
          "font-[family-name:var(--font-display)] font-semibold tracking-tight text-[var(--forest)]",
          sizes[size],
        )}
      >
        {BRAND.name}
      </span>
      {showTagline ? (
        <span className="mt-1 text-sm text-[var(--charcoal)]/70 group-hover:text-[var(--charcoal)]">
          {BRAND.tagline}
        </span>
      ) : null}
    </Link>
  );
}
