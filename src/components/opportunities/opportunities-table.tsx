"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { X } from "lucide-react";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EligibilityFailBadge,
  ScoreBadge,
} from "@/components/ui/score-badge";
import { SourceLabel } from "@/components/ui/source-label";
import {
  dismissOpportunity,
  saveOpportunityToPipeline,
} from "@/lib/opportunities/actions";
import { cn } from "@/lib/utils";

function DiscoverRowActions({
  row,
  alreadySaved,
  onSaved,
  onShowSaved,
}: {
  row: OpportunityRow;
  alreadySaved: boolean;
  onSaved: () => void;
  onShowSaved: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "saved" | "error">(
    alreadySaved ? "saved" : "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  function onSave() {
    setError(null);
    setHint(null);
    startTransition(async () => {
      const result = await saveOpportunityToPipeline(row.id, "triage", {
        sourceId: row.sourceId,
        externalId: row.externalId,
        title: row.title,
        agency: row.agency,
        location: row.location,
        dueAt: row.dueAt,
        noticeType: row.noticeType,
        summary: row.summary,
        isSynthetic: row.isSynthetic,
      });
      if (result.error) {
        setStatus("error");
        setError(result.error);
        return;
      }
      setStatus("saved");
      setHint(result.message || "Saved to Pipeline.");
      onSaved();
      onShowSaved();
      router.refresh();
      // Open the real Pipeline page (Neon-backed), not only the Discover filter.
      router.push("/opportunities");
    });
  }

  function onDismiss() {
    setError(null);
    startTransition(async () => {
      await dismissOpportunity(row.id);
      router.refresh();
    });
  }

  if (status === "saved") {
    return (
      <div className="flex flex-col items-end gap-0.5">
        <Button
          size="sm"
          variant="secondary"
          type="button"
          disabled={pending}
          onClick={() => router.push("/opportunities")}
        >
          Open Pipeline
        </Button>
        {hint ? (
          <p className="max-w-[12rem] text-right text-[10px] text-[var(--muted)]">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <div className="flex justify-end gap-1">
        <Button
          size="sm"
          variant="secondary"
          type="button"
          disabled={pending}
          onClick={onSave}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          type="button"
          disabled={pending}
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      </div>
      {error ? (
        <p className="max-w-[11rem] text-right text-[10px] text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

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
  externalId?: string | null;
  summary?: string | null;
  eligibilityFailCount?: number;
};

const columnHelper = createColumnHelper<OpportunityRow>();

export function OpportunitiesTable({
  data,
  mode = "pipeline",
  showMatch = false,
}: {
  data: OpportunityRow[];
  mode?: "pipeline" | "discover";
  /** When true, show profile Match column (Discover with active filters). */
  showMatch?: boolean;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [savedOnly, setSavedOnly] = useState(false);
  const [localStages, setLocalStages] = useState<Record<string, string>>({});
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("selected");

  const viewData = useMemo(() => {
    const withLocal = data.map((r) => ({
      ...r,
      stage: localStages[r.id] || r.stage,
    }));
    if (mode !== "discover" || !savedOnly) return withLocal;
    return withLocal.filter((r) => r.stage !== "new");
  }, [data, localStages, mode, savedOnly]);

  const selectedRow = useMemo(
    () => viewData.find((r) => r.id === selectedId) || null,
    [viewData, selectedId],
  );

  function openRow(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("selected", id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function clearSelected() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("selected");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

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
        <div className="min-w-[200px] max-w-[320px]">
          <button
            type="button"
            onClick={() => openRow(info.row.original.id)}
            className="line-clamp-1 text-left font-medium text-[var(--charcoal)] hover:text-[var(--forest)]"
          >
            {info.getValue()}
          </button>
          <div className="mt-0.5 text-[var(--muted)]">
            <SourceLabel
              sourceId={info.row.original.sourceId}
              externalId={info.row.original.externalId}
              compact
            />
            {info.row.original.isSynthetic ? (
              <span className="ml-1 text-[10px] text-amber-700">· demo</span>
            ) : null}
          </div>
        </div>
      ),
    }),
    columnHelper.accessor("agency", {
      header: "Agency",
      cell: (info) => (
        <span className="line-clamp-1 max-w-[140px] text-[var(--muted)]">
          {info.getValue() || "—"}
        </span>
      ),
    }),
    columnHelper.accessor("location", {
      header: "Location",
      cell: (info) => (
        <span className="line-clamp-1 max-w-[100px] text-[var(--muted)]">
          {info.getValue() || "—"}
        </span>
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
            })
          : "—",
    }),
    columnHelper.display({
      id: "fit",
      header: "Fit",
      cell: (info) => (
        <ScoreBadge score={info.row.original.fitScore} kind="fit" />
      ),
    }),
    ...(showMatch
      ? [
          columnHelper.display({
            id: "match",
            header: "Match",
            cell: (info: { row: { original: OpportunityRow } }) => (
              <ScoreBadge
                score={info.row.original.matchScore}
                kind="match"
              />
            ),
          }),
        ]
      : []),
    columnHelper.display({
      id: "flags",
      header: "Flags",
      cell: (info) => (
        <div className="flex flex-wrap gap-1">
          {info.row.original.isSynthetic ? (
            <Badge variant="warn">Demo</Badge>
          ) : (
            <Badge variant="success">Live</Badge>
          )}
          {info.row.original.noticeType ? (
            <Badge variant="outline">{info.row.original.noticeType}</Badge>
          ) : null}
          <EligibilityFailBadge
            count={info.row.original.eligibilityFailCount || 0}
          />
        </div>
      ),
    }),
    ...(mode === "discover"
      ? [
          columnHelper.display({
            id: "actions",
            header: "",
            cell: (info: { row: { original: OpportunityRow } }) => (
              <DiscoverRowActions
                row={info.row.original}
                alreadySaved={
                  info.row.original.stage !== "new" &&
                  info.row.original.stage !== "dismissed"
                }
                onSaved={() =>
                  setLocalStages((s) => ({
                    ...s,
                    [info.row.original.id]: "triage",
                  }))
                }
                onShowSaved={() => setSavedOnly(true)}
              />
            ),
          }),
        ]
      : []),
  ];

  const table = useReactTable({
    data: viewData,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selectedCount = Object.values(selected).filter(Boolean).length;
  const savedCount = data.filter(
    (r) => (localStages[r.id] || r.stage) !== "new",
  ).length;

  return (
    <div className="space-y-2">
      {mode === "discover" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--cloud)] px-3 py-2 text-[12px]">
          <p className="text-[var(--muted)]">
            {savedOnly
              ? `Showing ${viewData.length} saved notice${viewData.length === 1 ? "" : "s"} (Triage+). This is your pipeline list on Discover.`
              : `${savedCount} saved · click Save then “In Pipeline — show” to filter here.`}
          </p>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={savedOnly ? "secondary" : "outline"}
              type="button"
              onClick={() => setSavedOnly(true)}
            >
              Saved only
            </Button>
            <Button
              size="sm"
              variant={!savedOnly ? "secondary" : "outline"}
              type="button"
              onClick={() => setSavedOnly(false)}
            >
              All notices
            </Button>
          </div>
        </div>
      ) : null}
    <div className="flex max-w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <div className="min-w-0 flex-1 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr
                  key={hg.id}
                  className="border-b border-[var(--border)] bg-[var(--cloud)]"
                >
                  {hg.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-[0.04em] text-[var(--muted)]"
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
                    selectedId === row.original.id
                      ? "bg-[var(--mint)]/40"
                      : selected[row.original.id]
                        ? "bg-[var(--mint)]/50"
                        : "hover:bg-[var(--cloud)]",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-2.5 py-1.5 align-middle">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
          <span>
            {data.length} {data.length === 1 ? "row" : "rows"}
            {selectedCount > 0 ? ` · ${selectedCount} selected` : ""}
            {showMatch
              ? " · Fit = stored library score · Match = active profile filters"
              : " · Fit = stored library score"}
          </span>
        </div>
      </div>

      {selectedRow ? (
        <aside className="flex w-full max-w-[320px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
          <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
                Opportunity detail
              </p>
              <h2 className="mt-1 text-[13px] font-semibold leading-snug text-[var(--charcoal)]">
                {selectedRow.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={clearSelected}
              className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--cloud)]"
              aria-label="Close panel"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3 text-[12px]">
            <div className="flex flex-wrap gap-1">
              <ScoreBadge score={selectedRow.fitScore} kind="fit" />
              {showMatch ? (
                <ScoreBadge score={selectedRow.matchScore} kind="match" />
              ) : null}
              {selectedRow.isSynthetic ? (
                <Badge variant="warn">Synthetic Demo</Badge>
              ) : (
                <Badge variant="success">Live record</Badge>
              )}
              <EligibilityFailBadge
                count={selectedRow.eligibilityFailCount || 0}
              />
            </div>
            <dl className="space-y-2">
              <div>
                <dt className="text-[10px] text-[var(--muted)]">Agency</dt>
                <dd>{selectedRow.agency || "—"}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-[var(--muted)]">Location</dt>
                <dd>{selectedRow.location || "—"}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-[var(--muted)]">Source</dt>
                <dd>
                  <SourceLabel
                    sourceId={selectedRow.sourceId}
                    externalId={selectedRow.externalId}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-[var(--muted)]">Stage</dt>
                <dd>
                  {STAGE_LABELS[selectedRow.stage as OpportunityStage] ||
                    selectedRow.stage}
                </dd>
              </div>
            </dl>
            {selectedRow.summary ? (
              <p className="line-clamp-8 leading-relaxed text-[var(--muted)]">
                {selectedRow.summary}
              </p>
            ) : null}
            {(selectedRow.eligibilityFailCount || 0) > 0 ? (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-900">
                Mandatory eligibility blockers are recorded on this opportunity.
                Open the full record → Go/No-Go for the explicit failure list.
              </div>
            ) : null}
          </div>
          <div className="border-t border-[var(--border)] p-2.5">
            <Link href={`/opportunities/${selectedRow.id}`}>
              <Button className="w-full" size="sm">
                Open full opportunity
              </Button>
            </Link>
          </div>
        </aside>
      ) : null}
    </div>
    </div>
  );
}
