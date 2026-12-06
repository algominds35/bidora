"use server";

/**
 * Proactive Assistant analysis orchestration (session-gated).
 * Core work lives in intelligence-pipeline.ts.
 */
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { authorize } from "@/lib/auth/rbac";
import {
  runOpportunityIntelligencePipeline,
  type IntelligencePipelineResult,
} from "@/lib/analysis/intelligence-pipeline";

export type IntelligenceEnsureResult = IntelligencePipelineResult;

export async function ensureOpportunityIntelligence(
  opportunityId: string,
  opts?: { forceRefresh?: boolean },
): Promise<IntelligenceEnsureResult> {
  const session = await requireSession();
  authorize(session, "content.view");
  if (!session.orgId) {
    return {
      ok: false,
      message: "No organization on session.",
      queuedAnalyze: 0,
      drained: 0,
      ranMatch: false,
      ranGoNoGo: false,
      attachmentsDownloaded: 0,
      attachmentNote: "",
      requirementsCount: 0,
      projectMatchCount: 0,
      employeeMatchCount: 0,
    };
  }

  const result = await runOpportunityIntelligencePipeline({
    orgId: session.orgId,
    opportunityId,
    userId: session.userId,
    forceRefresh: opts?.forceRefresh === true,
  });

  if (result.ok) {
    revalidatePath(`/opportunities/${opportunityId}`);
    revalidatePath("/intelligence");
    revalidatePath("/assistant");
  }

  return result;
}
