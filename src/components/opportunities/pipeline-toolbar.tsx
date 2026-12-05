"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Filter, LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PipelineToolbar({
  view,
  q,
}: {
  view: string;
  q: string;
}) {
  const router = useRouter();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-[var(--cloud)] p-0.5">
          {(
            [
              { key: "kanban", label: "Pipeline", href: "kanban" },
              { key: "table", label: "Table", href: "table" },
            ] as const
          ).map((tab) => {
            const active =
              tab.key === "kanban" ? view !== "table" : view === "table";
            const params = new URLSearchParams();
            if (tab.href === "table") params.set("view", "table");
            if (q) params.set("q", q);
            return (
              <Link
                key={tab.key}
                href={`/opportunities${params.toString() ? `?${params}` : ""}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                  active
                    ? "bg-[var(--forest)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--charcoal)]",
                )}
              >
                {tab.key === "kanban" ? (
                  <LayoutGrid size={13} />
                ) : (
                  <List size={13} />
                )}
                {tab.label}
              </Link>
            );
          })}
          <span className="inline-flex cursor-not-allowed items-center rounded-md px-3 py-1.5 text-[12px] text-[var(--muted)]/50">
            Calendar
          </span>
          <span className="inline-flex cursor-not-allowed items-center rounded-md px-3 py-1.5 text-[12px] text-[var(--muted)]/50">
            Analytics
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" disabled>
            All Opportunities
          </Button>
          <Button type="button" variant="outline" size="sm" disabled>
            A/E & Engineering
          </Button>
          <Button type="button" variant="outline" size="sm" disabled>
            Federal
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled>
            <Filter size={14} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5">
        <form
          className="flex min-w-[200px] flex-1 items-center"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const nextQ = String(fd.get("q") || "").trim();
            const params = new URLSearchParams();
            if (view === "table") params.set("view", "table");
            if (nextQ) params.set("q", nextQ);
            router.push(
              `/opportunities${params.toString() ? `?${params}` : ""}`,
            );
          }}
        >
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search opportunities…"
            className="h-7 border-0 bg-transparent shadow-none focus:border-0"
            aria-label="Search opportunities"
          />
        </form>
        <Button type="button" variant="ghost" size="sm" disabled>
          <SlidersHorizontal size={14} />
          View settings
        </Button>
      </div>
    </div>
  );
}
