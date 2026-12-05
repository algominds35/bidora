import { cn } from "@/lib/utils";

/** Compact USA flag mark for US federal / SAM.gov source labels. */
export function UsFlag({
  className,
  title = "United States",
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 11"
      width="16"
      height="11"
      className={cn("inline-block shrink-0 rounded-[1px]", className)}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <rect width="16" height="11" fill="#B22234" />
      <path
        fill="#fff"
        d="M0 1.4h16v.85H0zm0 1.7h16v.85H0zm0 1.7h16v.85H0zm0 1.7h16v.85H0zm0 1.7h16v.85H0zm0 1.7h16v.85H0z"
      />
      <rect width="7.2" height="5.95" fill="#3C3B6E" />
      <g fill="#fff">
        <circle cx="1.2" cy="1" r="0.35" />
        <circle cx="2.4" cy="1" r="0.35" />
        <circle cx="3.6" cy="1" r="0.35" />
        <circle cx="4.8" cy="1" r="0.35" />
        <circle cx="6" cy="1" r="0.35" />
        <circle cx="1.8" cy="1.9" r="0.35" />
        <circle cx="3" cy="1.9" r="0.35" />
        <circle cx="4.2" cy="1.9" r="0.35" />
        <circle cx="5.4" cy="1.9" r="0.35" />
        <circle cx="1.2" cy="2.8" r="0.35" />
        <circle cx="2.4" cy="2.8" r="0.35" />
        <circle cx="3.6" cy="2.8" r="0.35" />
        <circle cx="4.8" cy="2.8" r="0.35" />
        <circle cx="6" cy="2.8" r="0.35" />
        <circle cx="1.8" cy="3.7" r="0.35" />
        <circle cx="3" cy="3.7" r="0.35" />
        <circle cx="4.2" cy="3.7" r="0.35" />
        <circle cx="5.4" cy="3.7" r="0.35" />
        <circle cx="1.2" cy="4.6" r="0.35" />
        <circle cx="2.4" cy="4.6" r="0.35" />
        <circle cx="3.6" cy="4.6" r="0.35" />
        <circle cx="4.8" cy="4.6" r="0.35" />
        <circle cx="6" cy="4.6" r="0.35" />
      </g>
    </svg>
  );
}
