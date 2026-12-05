"use client";

import Link from "next/link";
import { Calendar, MapPin } from "lucide-react";
import { moveOpportunityStageForm } from "@/lib/collaboration/actions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type KanbanCard = {
  id: string;
  title: string;
  agency: string | null;
  location: string | null;
  stage: string;
  dueAt: string | null;
  ownerName: string | null;
  isSynthetic: boolean;
  fitScore: number | null;
  estimatedValue: number | null;
  sourceId: string | null;
  noticeType: string | null;
  externalId: string | null;
};

function formatDue(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatValue(v: number | null) {
  if (v == null || !Number.isFinite(v)) return null;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`;
  return `$${Math.round(v)}`;
}

function fitTone(score: number) {
  if (score >= 75) return "bg-[var(--mint)]/50 text-[var(--forest)]";
  if (score >= 50) return "bg-amber-100 text-amber-950";
  return "bg-[var(--charcoal)]/8 text-[var(--charcoal)]/75";
}

export function PipelineKanban({
  stages,
  cards,
}: {
  stages: Array<{ key: string; label: string }>;
  cards: KanbanCard[];
}) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-6 pt-1">
      {stages.map((stage, colIndex) => {
        const column = cards.filter((c) => c.stage === stage.key);
        const emphasize = stage.key === "go" || stage.key === "pursuit";
        return (
          <div
            key={stage.key}
            className={cn(
              "flex w-[280px] shrink-0 flex-col rounded-2xl border bg-white/80 backdrop-blur-sm transition-shadow duration-300",
              emphasize
                ? "border-[var(--mint)]/50 shadow-[0_1px_0_rgba(16,47,41,0.04)]"
                : "border-[var(--forest)]/8",
            )}
            style={{ animationDelay: `${colIndex * 40}ms` }}
          >
            <div className="flex items-center justify-between px-3.5 py-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-sm",
                    emphasize ? "bg-[var(--forest)]" : "bg-[var(--charcoal)]/25",
                  )}
                />
                <h3 className="text-[13px] font-semibold tracking-tight text-[var(--forest)]">
                  {stage.label}
                </h3>
              </div>
              <span className="min-w-6 rounded-md bg-[var(--cloud)] px-1.5 py-0.5 text-center text-[11px] font-medium text-[var(--charcoal)]/70">
                {column.length}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2.5 px-2.5 pb-3">
              {column.map((card, i) => {
                const due = formatDue(card.dueAt);
                const value = formatValue(card.estimatedValue);
                const sourceLabel =
                  card.sourceId === "sam_gov"
                    ? "SAM.gov"
                    : card.sourceId === "manual"
                      ? "Manual"
                      : card.sourceId || "Source";
                return (
                  <article
                    key={card.id}
                    className="group rounded-xl border border-[var(--forest)]/8 bg-[var(--cloud)]/90 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--forest)]/18 hover:bg-white"
                    style={{ animationDelay: `${i * 30}ms` }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.08em] text-[var(--charcoal)]/45">
                      <span className="truncate font-medium text-[var(--forest)]/70">
                        {sourceLabel}
                        {card.externalId ? ` · ${card.externalId}` : ""}
                      </span>
                      {card.noticeType ? (
                        <span className="shrink-0">{card.noticeType}</span>
                      ) : null}
                    </div>

                    <Link
                      href={`/opportunities/${card.id}`}
                      className="block font-[family-name:var(--font-display)] text-[15px] leading-snug text-[var(--forest)] transition-colors group-hover:text-[#0c2520]"
                    >
                      {card.title}
                    </Link>

                    <div className="mt-2 space-y-1 text-xs text-[var(--charcoal)]/65">
                      {card.agency ? (
                        <p className="flex items-start gap-1.5">
                          <MapPin
                            size={12}
                            className="mt-0.5 shrink-0 opacity-60"
                          />
                          <span className="line-clamp-2">
                            {card.agency}
                            {card.location ? ` · ${card.location}` : ""}
                          </span>
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {value ? (
                          <span className="font-medium text-[var(--forest)]">
                            {value}
                            <span className="font-normal text-[var(--charcoal)]/45">
                              {" "}
                              est.
                            </span>
                          </span>
                        ) : null}
                        {due ? (
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} className="opacity-60" />
                            {due}
                          </span>
                        ) : null}
                      </div>
                      {card.ownerName ? (
                        <p className="text-[11px] text-[var(--charcoal)]/50">
                          Owner · {card.ownerName}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {card.fitScore != null ? (
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                            fitTone(card.fitScore),
                          )}
                        >
                          Fit {Math.round(card.fitScore)}%
                        </span>
                      ) : null}
                      {card.isSynthetic ? (
                        <Badge variant="warn" className="text-[10px]">
                          Synthetic
                        </Badge>
                      ) : null}
                    </div>

                    <form action={moveOpportunityStageForm} className="mt-3">
                      <input type="hidden" name="opportunityId" value={card.id} />
                      <select
                        name="stage"
                        defaultValue={card.stage}
                        onChange={(e) => e.currentTarget.form?.requestSubmit()}
                        className="h-8 w-full rounded-lg border border-[var(--forest)]/12 bg-white px-2 text-xs text-[var(--charcoal)] outline-none transition-colors focus:border-[var(--forest)]/30"
                        aria-label="Move stage"
                      >
                        {stages.map((s) => (
                          <option key={s.key} value={s.key}>
                            Move to {s.label}
                          </option>
                        ))}
                      </select>
                    </form>
                  </article>
                );
              })}
              {column.length === 0 ? (
                <div className="mx-0.5 flex flex-1 items-center justify-center rounded-xl border border-dashed border-[var(--forest)]/10 px-2 py-10 text-center text-xs text-[var(--charcoal)]/35">
                  No opportunities
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
