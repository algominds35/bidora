"use client";

import { useState } from "react";
import Link from "next/link";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  dismissOpportunity,
  saveOpportunityToPipeline,
} from "@/lib/opportunities/actions";
import { cn } from "@/lib/utils";

export type OpportunityRow = {
  id: string;
  title: string;
  agency: string | null;
  location: string | null;
  stage: string;
  dueAt: string | null;
  fitScore: number | null;
  matchScore?: number | null;
  sourceId: string;
  isSynthetic?: boolean;
  noticeType?: string | null;
};

const columnHelper = createColumnHelper<OpportunityRow>();

export function OpportunitiesTable({
  data,
  mode = "pipeline",
}: {
  data: OpportunityRow[];
  mode?: "pipeline" | "discover";
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const columns = [
    columnHelper.display({
      id: "select",
      header: () => <span className="sr-only">Select</span>,
      cell: ({ row }) => (
        <input
          type="checkbox"
          className="h-3.5 w-3.5 rounded border-[var(--border)]"
          checked={!!selected[row.original.id]}
          onChange={(e) =>
            setSelected((s) => ({
              ...s,
              [row.original.id]: e.target.checked,
            }))
          }
          aria-label={`Select ${row.original.title}`}
        />
      ),
    }),
    columnHelper.accessor("title", {
      header: "Opportunity",
      cell: (info) => (
        <div className="min-w-[220px]">
          <Link
            href={`/opportunities/${info.row.original.id}`}
            className="font-medium text-[var(--charcoal)] hover:text-[var(--forest)]"
          >
            {info.getValue()}
          </Link>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {info.row.original.sourceId}
            {info.row.original.isSynthetic ? " · demo" : ""}
          </p>
        </div>
      ),
    }),
    columnHelper.accessor("agency", {
      header: "Agency",
      cell: (info) => (
        <span className="text-[var(--muted)]">{info.getValue() || "—"}</span>
      ),
    }),
    columnHelper.accessor("location", {
      header: "Location",
      cell: (info) => (
        <span className="text-[var(--muted)]">{info.getValue() || "—"}</span>
      ),
    }),
    columnHelper.accessor("stage", {
      header: "Stage",
      cell: (info) => (
        <Badge variant="muted">
          {STAGE_LABELS[info.getValue() as OpportunityStage] || info.getValue()}
        </Badge>
      ),
    }),
    columnHelper.accessor("dueAt", {
      header: "Deadline",
      cell: (info) =>
        info.getValue()
          ? new Date(info.getValue()!).toLocaleDateString("en-US", {
              timeZone: "Europe/Paris",
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "—",
    }),
    columnHelper.display({
      id: "score",
      header: mode === "discover" ? "Match" : "Fit",
      cell: (info) => {
        const v =
          mode === "discover"
            ? info.row.original.matchScore
            : info.row.original.fitScore;
        return v != null ? (
          <span className="tabular-nums text-[var(--charcoal)]">{v}%</span>
        ) : (
          <span className="text-[var(--muted)]">—</span>
        );
      },
    }),
    columnHelper.display({
      id: "flags",
      header: "Flags",
      cell: (info) => (
        <div className="flex flex-wrap gap-1">
          {info.row.original.isSynthetic ? (
            <Badge variant="warn">Demo</Badge>
          ) : null}
          {info.row.original.noticeType ? (
            <Badge variant="outline">{info.row.original.noticeType}</Badge>
          ) : null}
        </div>
      ),
    }),
    ...(mode === "discover"
      ? [
          columnHelper.display({
            id: "actions",
            header: "",
            cell: (info) => (
              <div className="flex justify-end gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() =>
                    void saveOpportunityToPipeline(
                      info.row.original.id,
                      "triage",
                    )
                  }
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() => void dismissOpportunity(info.row.original.id)}
                >
                  Dismiss
                </Button>
              </div>
            ),
          }),
        ]
      : []),
  ];

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selectedCount = Object.values(selected).filter(Boolean).length;

  return (
    <div className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-[var(--border)] bg-[var(--cloud)]"
              >
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-3 py-2 text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--muted)]"
                  >
                    {header.isPlaceholder ? null : (
                      <button
                        type="button"
                        className={cn(
                          header.column.getCanSort() &&
                            "cursor-pointer hover:text-[var(--charcoal)]",
                        )}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-[var(--border)] last:border-0",
                  selected[row.original.id]
                    ? "bg-[var(--mint)]/50"
                    : "hover:bg-[var(--cloud)]",
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3 py-2 align-middle">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border)] px-3 py-2 text-[12px] text-[var(--muted)]">
        <span>
          {data.length} {data.length === 1 ? "row" : "rows"}
          {selectedCount > 0 ? ` · ${selectedCount} selected` : ""}
        </span>
      </div>
    </div>
  );
}
