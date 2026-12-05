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
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5">
      <form
        className="flex min-w-[200px] flex-1 items-center gap-2"
        action="/opportunities"
        method="get"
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
        {view === "table" ? (
          <input type="hidden" name="view" value="table" />
        ) : null}
        <Input
          name="q"
          defaultValue={q}
          placeholder="Search opportunities…"
          className="h-7 border-0 bg-transparent shadow-none focus:border-0"
          aria-label="Search opportunities"
        />
      </form>

      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="sm" disabled title="Coming soon">
          <Filter size={14} />
          Filter
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled title="Coming soon">
          <SlidersHorizontal size={14} />
          Sort
        </Button>
        <div className="mx-1 h-4 w-px bg-[var(--border)]" />
        <Link
          href={`/opportunities?view=kanban${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12px]",
            view !== "table"
              ? "bg-[var(--cloud)] font-medium text-[var(--charcoal)]"
              : "text-[var(--muted)] hover:text-[var(--charcoal)]",
          )}
        >
          <LayoutGrid size={14} />
          Board
        </Link>
        <Link
          href={`/opportunities?view=table${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12px]",
            view === "table"
              ? "bg-[var(--cloud)] font-medium text-[var(--charcoal)]"
              : "text-[var(--muted)] hover:text-[var(--charcoal)]",
          )}
        >
          <List size={14} />
          Table
        </Link>
      </div>
    </div>
  );
}
