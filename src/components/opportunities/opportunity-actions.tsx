"use client";

import {
  dismissOpportunity,
  saveOpportunityToPipeline,
  updateOpportunityStage,
} from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { STAGE_LABELS, type OpportunityStage } from "@/lib/constants";

export function OpportunityActions({
  opportunityId,
  stage,
  stages,
}: {
  opportunityId: string;
  stage: string;
  stages: readonly string[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className="h-9 rounded-md border border-[var(--forest)]/15 bg-white px-2 text-sm"
        value={stage}
        onChange={(e) => void updateOpportunityStage(opportunityId, e.target.value)}
      >
        {stages.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABELS[s as OpportunityStage] || s}
          </option>
        ))}
      </select>
      <Button
        size="sm"
        variant="secondary"
        type="button"
        onClick={() => void saveOpportunityToPipeline(opportunityId, stage)}
      >
        Save to pipeline
      </Button>
      <Button
        size="sm"
        variant="ghost"
        type="button"
        onClick={() => void dismissOpportunity(opportunityId)}
      >
        Dismiss
      </Button>
    </div>
  );
}
