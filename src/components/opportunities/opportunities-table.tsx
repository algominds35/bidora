"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

export type OpportunityRow = {
  id: string;
  title: string;
  agency: string | null;
  location: string | null;
  stage: string;
  dueAt: string | null;
  fitScore: number | null;
  sourceId: string;
};

const columnHelper = createColumnHelper<OpportunityRow>();

const columns = [
  columnHelper.accessor("title", {
    header: "Opportunity",
    cell: (info) => (
      <div>
        <p className="font-medium text-[var(--charcoal)]">{info.getValue()}</p>
        <p className="text-xs text-[var(--charcoal)]/55">
          {info.row.original.agency || "—"} · {info.row.original.sourceId}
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
  columnHelper.accessor("fitScore", {
    header: "Fit",
    cell: (info) =>
      info.getValue() != null ? (
        <span className="tabular-nums">{info.getValue()}</span>
      ) : (
        "—"
      ),
  }),
];

export function OpportunitiesTable({ data }: { data: OpportunityRow[] }) {
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--forest)]/10 bg-white/80">
      <table className="w-full min-w-[640px] text-left text-sm">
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
