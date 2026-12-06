"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ensureOpportunityIntelligence } from "@/lib/analysis/intelligence-actions";

export function EnsureIntelligenceButton({
  opportunityId,
}: {
  opportunityId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const res = await ensureOpportunityIntelligence(opportunityId);
            setNote(res.message);
            router.refresh();
          });
        }}
      >
        {pending ? "Refreshing…" : "Refresh Intelligence"}
      </Button>
      {note ? (
        <p className="max-w-[16rem] text-right text-[10px] text-[var(--muted)]">
          {note}
        </p>
      ) : null}
    </div>
  );
}
