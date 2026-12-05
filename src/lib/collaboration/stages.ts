import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { OPPORTUNITY_STAGES, STAGE_LABELS } from "@/lib/constants";
import { db } from "@/lib/db";
import { pipelineStages } from "@/lib/db/schema";

/** Ensure default BD stages exist for an org (safe to call from Server Components). */
export function ensureDefaultPipelineStages(orgId: string) {
  const existing = db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
  if (existing.length > 0) return existing;

  OPPORTUNITY_STAGES.forEach((key, i) => {
    db.insert(pipelineStages)
      .values({
        id: nanoid(),
        orgId,
        stageKey: key,
        label: STAGE_LABELS[key],
        sortOrder: i,
        isActive: true,
      })
      .run();
  });

  return db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
}
