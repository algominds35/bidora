"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Building2,
  Calendar,
  DollarSign,
  GripVertical,
  MapPin,
  X,
} from "lucide-react";
import { moveOpportunityStageById } from "@/lib/collaboration/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  summary: string | null;
};

const STAGE_DOT: Record<string, string> = {
  new: "bg-zinc-400",
  triage: "bg-sky-500",
  go: "bg-emerald-500",
  no_go: "bg-rose-400",
  pursuit: "bg-[var(--forest)]",
  submitted: "bg-violet-500",
  won: "bg-lime-500",
  lost: "bg-zinc-300",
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

function qualificationLabel(card: KanbanCard) {
  if (card.stage === "go") return { label: "Go", tone: "mint" as const };
  if (card.stage === "no_go") return { label: "No-Go", tone: "warn" as const };
  if (card.fitScore != null && card.fitScore >= 70)
    return { label: "Strong fit", tone: "mint" as const };
  if (card.fitScore != null && card.fitScore < 50)
    return { label: "Weak fit", tone: "warn" as const };
  return { label: "Unreviewed", tone: "muted" as const };
}

function formatValue(v: number | null) {
  if (v == null || !Number.isFinite(v)) return null;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M (est.)`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K (est.)`;
  return `$${Math.round(v)} (est.)`;
}

function CardBody({
  card,
  dragging,
  selected,
  dragHandleProps,
}: {
  card: KanbanCard;
  dragging?: boolean;
  selected?: boolean;
  dragHandleProps?: Record<string, unknown>;
}) {
  const due = formatDue(card.dueAt);
  const value = formatValue(card.estimatedValue);
  const source =
    card.sourceId === "sam_gov"
      ? "SAM.gov"
      : card.sourceId === "manual"
        ? "Manual"
        : card.sourceId || "Source";

  return (
    <div
      className={cn(
        "rounded-md border border-[var(--border)] bg-[var(--surface)] p-2",
        dragging && "border-[var(--forest)] ring-1 ring-[var(--forest)]/30",
        selected && "border-[var(--forest)] ring-1 ring-[var(--forest)]/20",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.05em] text-[var(--muted)]">
        <span className="truncate font-medium">
          {source}
          {card.externalId ? ` · ${card.externalId}` : ""}
        </span>
        <button
          type="button"
          className="cursor-grab rounded p-0.5 text-[var(--muted)] hover:bg-[var(--cloud)] active:cursor-grabbing"
          aria-label="Drag card"
          {...dragHandleProps}
        >
          <GripVertical size={12} />
        </button>
      </div>

      <Link
        href={`/opportunities?selected=${encodeURIComponent(card.id)}`}
        data-testid="open-opportunity-detail"
        data-opp-id={card.id}
        className="line-clamp-2 text-left text-[12px] font-semibold leading-snug text-[var(--charcoal)] hover:text-[var(--forest)]"
        scroll={false}
      >
        {card.title}
      </Link>

      <div className="mt-1.5 space-y-0.5 text-[11px] text-[var(--muted)]">
        {card.agency ? (
          <p className="flex items-center gap-1 truncate">
            <Building2 size={11} className="shrink-0" />
            <span className="truncate">{card.agency}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap gap-x-2 gap-y-0.5">
          {value ? (
            <span className="inline-flex items-center gap-1">
              <DollarSign size={11} />
              {value}
            </span>
          ) : null}
          {due ? (
            <span className="inline-flex items-center gap-1">
              <Calendar size={11} />
              {due}
            </span>
          ) : null}
        </div>
        {card.location ? (
          <p className="flex items-center gap-1 truncate">
            <MapPin size={11} className="shrink-0" />
            <span className="truncate">{card.location}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {card.fitScore != null ? (
          <Badge variant="mint">Fit {Math.round(card.fitScore)}%</Badge>
        ) : null}
        {card.isSynthetic ? <Badge variant="warn">Demo</Badge> : null}
      </div>
    </div>
  );
}

function SortableCard({
  card,
  selected,
}: {
  card: KanbanCard;
  selected?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, data: { stage: card.stage } });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      className="touch-none"
      data-kanban-card={card.id}
      {...attributes}
    >
      <CardBody
        card={card}
        selected={selected}
        dragHandleProps={listeners as Record<string, unknown>}
      />
    </div>
  );
}

function Column({
  stageKey,
  label,
  cards,
  selectedId,
}: {
  stageKey: string;
  label: string;
  cards: KanbanCard[];
  selectedId: string | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${stageKey}` });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-[240px] shrink-0 flex-col rounded-lg border border-[var(--border)] bg-[#f0f0f2] p-2",
        isOver && "border-[var(--forest)]/30 bg-[var(--mint)]/35",
      )}
    >
      <div className="mb-2 flex items-center gap-2 px-0.5">
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            STAGE_DOT[stageKey] || "bg-zinc-400",
          )}
        />
        <h3 className="text-[12px] font-semibold text-[var(--charcoal)]">
          {label}
        </h3>
        <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--muted)]">
          {cards.length}
        </span>
      </div>
      <SortableContext
        items={cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[100px] flex-col gap-1.5">
          {cards.map((card) => (
            <SortableCard
              key={card.id}
              card={card}
              selected={selectedId === card.id}
            />
          ))}
          {cards.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border)] bg-white/50 px-2 py-6 text-[11px] text-[var(--muted)]">
              Drop here
            </div>
          ) : null}
        </div>
      </SortableContext>
    </div>
  );
}

function DetailPanel({
  card,
  stages,
  onClose,
  onMoved,
}: {
  card: KanbanCard;
  stages: Array<{ key: string; label: string }>;
  onClose: () => void;
  onMoved: (id: string, stage: string) => void;
}) {
  const [, startTransition] = useTransition();
  const due = formatDue(card.dueAt);
  const qual = qualificationLabel(card);

  return (
    <aside className="flex w-full max-w-[340px] shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--muted)]">
            Opportunity detail
          </p>
          <h2 className="mt-1 text-[14px] font-semibold leading-snug text-[var(--charcoal)]">
            {card.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[var(--muted)] hover:bg-[var(--cloud)]"
          aria-label="Close panel"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5 text-[13px]">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={qual.tone}>{qual.label}</Badge>
          {card.fitScore != null ? (
            <Badge variant="mint">Fit {Math.round(card.fitScore)}%</Badge>
          ) : (
            <Badge variant="muted">No fit score</Badge>
          )}
          {card.isSynthetic ? <Badge variant="warn">Synthetic Demo</Badge> : null}
          {card.noticeType ? (
            <Badge variant="outline">{card.noticeType}</Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-[var(--border)] bg-[var(--cloud)]/50 px-2.5 py-2">
            <p className="text-[10px] uppercase tracking-[0.04em] text-[var(--muted)]">
              Deadline
            </p>
            <p className="mt-0.5 font-medium text-[var(--charcoal)]">
              {due || "—"}
            </p>
          </div>
          <div className="rounded-md border border-[var(--border)] bg-[var(--cloud)]/50 px-2.5 py-2">
            <p className="text-[10px] uppercase tracking-[0.04em] text-[var(--muted)]">
              Owner
            </p>
            <p className="mt-0.5 truncate font-medium text-[var(--charcoal)]">
              {card.ownerName || "Unassigned"}
            </p>
          </div>
        </div>

        <dl className="space-y-2">
          <div>
            <dt className="text-[11px] text-[var(--muted)]">Agency</dt>
            <dd className="text-[var(--charcoal)]">{card.agency || "—"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--muted)]">Location</dt>
            <dd className="text-[var(--charcoal)]">{card.location || "—"}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--muted)]">Source</dt>
            <dd className="text-[var(--charcoal)]">
              {card.sourceId || "—"}
              {card.externalId ? ` · ${card.externalId}` : ""}
            </dd>
          </div>
        </dl>

        {card.summary ? (
          <div>
            <p className="text-[11px] text-[var(--muted)]">Summary</p>
            <p className="mt-1 line-clamp-6 leading-relaxed text-[var(--charcoal)]">
              {card.summary}
            </p>
          </div>
        ) : null}

        <div>
          <p className="mb-1 text-[11px] text-[var(--muted)]">Fit evidence</p>
          <p className="rounded-md border border-[var(--border)] bg-[var(--cloud)] px-2.5 py-2 text-[12px] leading-relaxed text-[var(--muted)]">
            {card.fitScore != null
              ? `Stored fit ${Math.round(card.fitScore)}% from Bidora matching — not a live AI prediction. Open full record for project/people evidence.`
              : "No stored fit score. Run matching from the opportunity page after library data is available."}
          </p>
        </div>

        <div>
          <label
            className="text-[11px] text-[var(--muted)]"
            htmlFor="panel-stage"
          >
            Move stage
          </label>
          <select
            id="panel-stage"
            className="mt-1 h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[13px]"
            value={card.stage}
            onChange={(e) => {
              const stage = e.target.value;
              startTransition(async () => {
                await moveOpportunityStageById(card.id, stage);
                onMoved(card.id, stage);
              });
            }}
          >
            {stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="border-t border-[var(--border)] p-3">
        <Link href={`/opportunities/${card.id}`}>
          <Button className="w-full" size="sm">
            Open full opportunity
          </Button>
        </Link>
      </div>
    </aside>
  );
}

export function PipelineKanban({
  stages,
  cards: initialCards,
}: {
  stages: Array<{ key: string; label: string }>;
  cards: KanbanCard[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cards, setCards] = useState(initialCards);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const selectedId = searchParams.get("selected");

  useEffect(() => {
    setCards(initialCards);
  }, [initialCards]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const byStage = useMemo(() => {
    const map: Record<string, KanbanCard[]> = {};
    for (const s of stages) map[s.key] = [];
    for (const c of cards) {
      if (!map[c.stage]) map[c.stage] = [];
      map[c.stage].push(c);
    }
    return map;
  }, [cards, stages]);

  const activeCard = cards.find((c) => c.id === activeId) || null;
  const selected = cards.find((c) => c.id === selectedId) || null;

  function clearSelected() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("selected");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const oppId = String(active.id);
    const overId = String(over.id);
    let nextStage: string | null = null;
    if (overId.startsWith("col-")) {
      nextStage = overId.replace("col-", "");
    } else {
      const overCard = cards.find((c) => c.id === overId);
      nextStage = overCard?.stage || null;
    }
    if (!nextStage) return;
    const current = cards.find((c) => c.id === oppId);
    if (!current || current.stage === nextStage) return;

    setCards((prev) =>
      prev.map((c) => (c.id === oppId ? { ...c, stage: nextStage! } : c)),
    );
    startTransition(async () => {
      const res = await moveOpportunityStageById(oppId, nextStage!);
      if (res.error) {
        setCards(initialCards);
      }
    });
  }

  return (
    <div className="flex min-h-[420px] max-w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <div className="min-w-0 flex-1 overflow-x-auto p-2.5">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        >
          <div className="flex gap-3">
            {stages.map((stage) => (
              <Column
                key={stage.key}
                stageKey={stage.key}
                label={stage.label}
                cards={byStage[stage.key] || []}
                selectedId={selectedId}
              />
            ))}
          </div>
          <DragOverlay>
            {activeCard ? (
              <div className="w-[250px] opacity-95">
                <CardBody card={activeCard} dragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
      {selected ? (
        <DetailPanel
          card={selected}
          stages={stages}
          onClose={clearSelected}
          onMoved={(id, stage) => {
            setCards((prev) =>
              prev.map((c) => (c.id === id ? { ...c, stage } : c)),
            );
          }}
        />
      ) : null}
    </div>
  );
}
