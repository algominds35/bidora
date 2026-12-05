import { eq } from "drizzle-orm";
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

  for (const [i, key] of OPPORTUNITY_STAGES.entries()) {
    try {
      db.insert(pipelineStages)
        .values({
          // Deterministic per org+stage so concurrent cold starts don't collide
          id: `stage_${orgId}_${key}`.slice(0, 64),
          orgId,
          stageKey: key,
          label: STAGE_LABELS[key],
          sortOrder: i,
          isActive: true,
        })
        .run();
    } catch {
      // Race / FK: another request may have inserted, or org was just reconciled
    }
  }

  return db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
}
