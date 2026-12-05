"use client";

import Link from "next/link";
import { moveOpportunityStageForm } from "@/lib/collaboration/actions";
import { Badge } from "@/components/ui/badge";

export type KanbanCard = {
  id: string;
  title: string;
  agency: string | null;
  stage: string;
  dueAt: string | null;
  ownerName: string | null;
  isSynthetic: boolean;
};

export function PipelineKanban({
  stages,
  cards,
}: {
  stages: Array<{ key: string; label: string }>;
  cards: KanbanCard[];
}) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {stages.map((stage) => {
        const column = cards.filter((c) => c.stage === stage.key);
        return (
          <div
            key={stage.key}
            className="flex w-64 shrink-0 flex-col rounded-xl border border-[var(--forest)]/10 bg-white/60"
          >
            <div className="flex items-center justify-between border-b border-[var(--forest)]/10 px-3 py-2">
              <h3 className="text-sm font-medium text-[var(--forest)]">
                {stage.label}
              </h3>
              <Badge variant="muted">{column.length}</Badge>
            </div>
            <div className="flex flex-1 flex-col gap-2 p-2">
              {column.map((card) => (
                <div
                  key={card.id}
                  className="rounded-lg border border-[var(--forest)]/10 bg-[var(--cloud)] p-3 shadow-sm"
                >
                  <Link
                    href={`/opportunities/${card.id}`}
                    className="text-sm font-medium text-[var(--forest)] hover:underline"
                  >
                    {card.title}
                  </Link>
                  <p className="mt-1 text-xs text-[var(--charcoal)]/55">
                    {card.agency || "—"}
                    {card.ownerName ? ` · ${card.ownerName}` : ""}
                  </p>
                  {card.isSynthetic ? (
                    <Badge variant="warn" className="mt-2">
                      Synthetic
                    </Badge>
                  ) : null}
                  <form action={moveOpportunityStageForm} className="mt-2">
                    <input type="hidden" name="opportunityId" value={card.id} />
                    <select
                      name="stage"
                      defaultValue={card.stage}
                      onChange={(e) => e.currentTarget.form?.requestSubmit()}
                      className="h-8 w-full rounded-md border border-[var(--forest)]/15 bg-white px-2 text-xs"
                      aria-label="Move stage"
                    >
                      {stages.map((s) => (
                        <option key={s.key} value={s.key}>
                          Move to {s.label}
                        </option>
                      ))}
                    </select>
                  </form>
                </div>
              ))}
              {column.length === 0 ? (
                <p className="px-1 py-4 text-center text-xs text-[var(--charcoal)]/40">
                  Empty
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
