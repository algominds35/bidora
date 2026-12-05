"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, List } from "lucide-react";
import { Input } from "@/components/ui/input";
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
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg bg-[var(--cloud)] p-0.5">
        {(
          [
            { key: "kanban", label: "Pipeline" },
            { key: "table", label: "Table" },
          ] as const
        ).map((tab) => {
          const active =
            tab.key === "kanban" ? view !== "table" : view === "table";
          const params = new URLSearchParams();
          if (tab.key === "table") params.set("view", "table");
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
      </div>

      <form
        className="flex min-w-[180px] flex-1 items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2"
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
          className="h-8 border-0 bg-transparent shadow-none focus:border-0"
          aria-label="Search opportunities"
        />
      </form>
    </div>
  );
}
