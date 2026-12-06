import Link from "next/link";
import { Button } from "@/components/ui/button";

export function DiscoverPagination({
  page,
  pageSize,
  total,
  params,
}: {
  page: number;
  pageSize: number;
  total: number;
  params: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return (
      <p className="text-[12px] text-[var(--muted)]">
        Showing {total} opportunit{total === 1 ? "y" : "ies"}
      </p>
    );
  }

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  function hrefFor(p: number) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v) q.set(k, v);
    }
    q.set("page", String(p));
    return `/opportunities/discover?${q.toString()}`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
      <p className="text-[12px] text-[var(--muted)]">
        Showing {start}–{end} of {total} · page {page} / {totalPages} ·{" "}
        {pageSize} per page
      </p>
      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)}>
            <Button size="sm" variant="outline" type="button">
              Previous
            </Button>
          </Link>
        ) : (
          <Button size="sm" variant="outline" type="button" disabled>
            Previous
          </Button>
        )}
        {page < totalPages ? (
          <Link href={hrefFor(page + 1)}>
            <Button size="sm" variant="outline" type="button">
              Next
            </Button>
          </Link>
        ) : (
          <Button size="sm" variant="outline" type="button" disabled>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}
