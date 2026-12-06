"use server";

/**
 * Proactive Bidora Intelligence — queue/drain analyze, match, Go/No-Go draft
 * without requiring a chat prompt. Reuses existing engines only.
 */
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { authorize } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { jobs, opportunities, opportunityRequirements } from "@/lib/db/schema";
import {
  drainOpportunityAnalyzeQueue,
  queueOpportunityAnalyses,
} from "@/lib/opportunities/opportunity-analyze";
import {
  runGoNoGoDraft,
  runOpportunityMatching,
} from "@/lib/library/actions";
import { latestGoNoGo, latestMatchRun } from "@/lib/queries/library";

export type IntelligenceEnsureResult = {
  ok: boolean;
  message: string;
  queuedAnalyze: number;
  drained: number;
  ranMatch: boolean;
  ranGoNoGo: boolean;
};

export async function ensureOpportunityIntelligence(
  opportunityId: string,
): Promise<IntelligenceEnsureResult> {
  const session = await requireSession();
  authorize(session, "content.view");

  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opportunityId),
        eq(opportunities.orgId, session.orgId),
      ),
    )
    .get();
  if (!opp) {
    return {
      ok: false,
      message: "Opportunity not found.",
      queuedAnalyze: 0,
      drained: 0,
      ranMatch: false,
      ranGoNoGo: false,
    };
  }

  const reqs = db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, session.orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();

  let queuedAnalyze = 0;
  if (reqs.length === 0) {
    queuedAnalyze = await queueOpportunityAnalyses(session.orgId, [
      opportunityId,
    ]);
  } else {
    const pending = db
      .select()
      .from(jobs)
      .where(
        and(
          eq(jobs.orgId, session.orgId),
          eq(jobs.kind, "opportunity_analyze"),
          eq(jobs.status, "queued"),
        ),
      )
      .all()
      .some((j) => j.inputRef === opportunityId);
    if (pending) queuedAnalyze = 1;
  }

  // Drain a small batch so Intelligence fills without waiting for cron.
  const drain = await drainOpportunityAnalyzeQueue(8);
  const drained = drain.processed;

  let ranMatch = false;
  if (!latestMatchRun(session.orgId, opportunityId)) {
    try {
      const matchResult = await runOpportunityMatching(opportunityId);
      ranMatch = Boolean(matchResult.ok);
    } catch {
      ranMatch = false;
    }
  }

  let ranGoNoGo = false;
  if (!latestGoNoGo(session.orgId, opportunityId)) {
    try {
      const gng = await runGoNoGoDraft(opportunityId);
      ranGoNoGo = Boolean(gng.ok);
    } catch {
      ranGoNoGo = false;
    }
  }

  revalidatePath(`/opportunities/${opportunityId}`);
  revalidatePath("/intelligence");
  revalidatePath("/assistant");

  return {
    ok: true,
    message: "Bidora Intelligence refreshed from verified engines.",
    queuedAnalyze,
    drained,
    ranMatch,
    ranGoNoGo,
  };
}
