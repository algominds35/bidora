import { NextResponse } from "next/server";
import {
  ingestSamBulkNationwide,
  listNeonOrgIdsForSync,
} from "@/lib/opportunities/sam-bulk-ingest";
import { BULK_IMPORT_SOFT_CAP } from "@/lib/integrations/procurement/sam/bulk-csv";
import { drainOpportunityAnalyzeQueue } from "@/lib/opportunities/opportunity-analyze";

export const runtime = "nodejs";
/** Keep ≤60 for Hobby; raise on Pro if full-file Sync needs more wall time. */
export const maxDuration = 60;

function authorizeCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // Allow Vercel Cron when CRON_SECRET unset only in non-production.
    if (process.env.VERCEL !== "1") return true;
    const auth = req.headers.get("authorization") || "";
    return auth.startsWith("Bearer ");
  }
  const auth = req.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

/**
 * Daily nationwide A/E sync from SAM bulk CSV → Neon for each org.
 * Does not call the Opportunities API (avoids customer search 429s).
 */
export async function GET(req: Request) {
  if (!authorizeCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orgs = await listNeonOrgIdsForSync();
  if (orgs.length === 0) {
    return NextResponse.json({
      ok: true,
      message: "No Neon orgs to sync",
      orgs: 0,
    });
  }

  const results: Array<Record<string, unknown>> = [];
  for (const org of orgs) {
    try {
      const r = await ingestSamBulkNationwide(
        {
          orgId: org.id,
          orgName: org.name,
          orgSlug: org.slug,
        },
        {
          limit: BULK_IMPORT_SOFT_CAP,
          maxScan: 120_000,
          timeoutMs: 240_000,
          fullFile: true,
          filterMode: "ae_strict",
          queueAnalysis: true,
        },
      );
      results.push({
        orgId: org.id,
        slug: org.slug,
        created: r.created,
        updated: r.updated,
        imported: r.imported,
        matchedTotal: r.matchedTotal,
        scanned: r.scanned,
        analyzeQueued: r.analyzeQueued,
        failed: r.failed,
      });
    } catch (err) {
      results.push({
        orgId: org.id,
        slug: org.slug,
        error: err instanceof Error ? err.message.slice(0, 200) : "failed",
      });
    }
  }

  // Drain analyze on the same daily run so Hobby (1×/day cron limit per job)
  // still processes newly imported notices without an hourly schedule.
  const analyze = await drainOpportunityAnalyzeQueue(40);

  return NextResponse.json({
    ok: true,
    orgs: orgs.length,
    results,
    analyze,
  });
}
