"use client";

import Link from "next/link";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  dismissOpportunity,
  saveOpportunityToPipeline,
} from "@/lib/opportunities/actions";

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
  const columns = [
    columnHelper.accessor("title", {
      header: "Opportunity",
      cell: (info) => (
        <div>
          <Link
            href={`/opportunities/${info.row.original.id}`}
            className="font-medium text-[var(--forest)] hover:underline"
          >
            {info.getValue()}
          </Link>
          <p className="text-xs text-[var(--charcoal)]/55">
            {info.row.original.agency || "—"} · {info.row.original.sourceId}
            {info.row.original.isSynthetic ? " · synthetic" : ""}
          </p>
        </div>
      ),
    }),
    columnHelper.accessor("location", {
      header: "Location",
      cell: (info) => info.getValue() || "—",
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
      header: "Due",
      cell: (info) =>
        info.getValue()
          ? new Date(info.getValue()!).toLocaleDateString("en-US", {
              timeZone: "Europe/Paris",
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
        return v != null ? <span className="tabular-nums">{v}</span> : "—";
      },
    }),
    columnHelper.display({
      id: "flags",
      header: "",
      cell: (info) => (
        <div className="flex flex-wrap gap-1 justify-end">
          {info.row.original.isSynthetic ? (
            <Badge variant="warn">Synthetic</Badge>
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
              <div className="flex gap-1 justify-end">
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() =>
                    void saveOpportunityToPipeline(info.row.original.id, "triage")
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
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--forest)]/10 bg-white/80">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-[var(--forest)]/10 bg-[var(--forest)]/[0.03] text-xs uppercase tracking-wide text-[var(--charcoal)]/55">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th key={header.id} className="px-4 py-3 font-medium">
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-[var(--forest)]/6 last:border-0 hover:bg-[var(--mint)]/10"
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className="px-4 py-3 align-top">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
