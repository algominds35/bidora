/**
 * Batch upsert SAM bulk-CSV matches into Neon (+ optional SQLite mirror)
 * and enqueue cheap background analysis for newly created rows only.
 */
import type { NormalizedOpportunity } from "@/lib/integrations/procurement/types";
import {
  BULK_IMPORT_SOFT_CAP,
  searchSamBulkCsv,
} from "@/lib/integrations/procurement/sam/bulk-csv";

export type SamBulkIngestResult = {
  created: number;
  updated: number;
  failed: number;
  scanned: number;
  matchedTotal: number;
  imported: number;
  analyzeQueued: number;
  source: "bulk_csv";
  bytesCovered: number;
  fileBytes: number | null;
  limit: number;
};

export type SamBulkIngestOrg = {
  orgId: string;
  orgName?: string;
  orgSlug?: string;
  actorUserId?: string;
};

const UPSERT_BATCH = 40;

export async function ingestSamBulkNationwide(
  org: SamBulkIngestOrg,
  opts: {
    keywords?: string;
    limit?: number;
    maxScan?: number;
    timeoutMs?: number;
    fullFile?: boolean;
    filterMode?: "ae_strict" | "keywords";
    queueAnalysis?: boolean;
  } = {},
): Promise<SamBulkIngestResult> {
  const limit = Math.min(
    opts.limit ?? BULK_IMPORT_SOFT_CAP,
    BULK_IMPORT_SOFT_CAP,
  );
  const bulk = await searchSamBulkCsv({
    keywords: opts.keywords,
    limit,
    maxScan: opts.maxScan ?? 120_000,
    timeoutMs: opts.timeoutMs ?? 120_000,
    fullFile: opts.fullFile !== false,
    filterMode: opts.filterMode ?? "ae_strict",
  });

  const {
    ensureNeonOrgScaffold,
    neonOpportunitiesEnabled,
    upsertNeonOpportunityForOrg,
  } = await import("@/lib/db/neon-opportunities");
  const { upsertOpportunityForOrg } = await import(
    "@/lib/opportunities/upsert"
  );

  let useNeon = neonOpportunitiesEnabled();
  if (useNeon) {
    try {
      await ensureNeonOrgScaffold({
        orgId: org.orgId,
        orgName: org.orgName,
        orgSlug: org.orgSlug,
      });
    } catch (err) {
      console.error(
        "[bidora] neon scaffold failed during bulk ingest",
        err instanceof Error ? err.message : err,
      );
      useNeon = false;
    }
  }

  let created = 0;
  let updated = 0;
  let failed = 0;
  const newIds: string[] = [];

  const items = bulk.items;
  for (let i = 0; i < items.length; i += UPSERT_BATCH) {
    const chunk = items.slice(i, i + UPSERT_BATCH);
    await Promise.all(
      chunk.map(async (item) => {
        const liveItem = { ...item, isSynthetic: false as const };
        try {
          if (useNeon) {
            const result = await upsertNeonOpportunityForOrg(
              org.orgId,
              liveItem,
              { stage: "new" },
            );
            if (result.created) {
              created += 1;
              newIds.push(result.id);
            } else {
              updated += 1;
            }
            try {
              upsertOpportunityForOrg(org.orgId, liveItem, {
                actorUserId: org.actorUserId,
                stage: "new",
              });
            } catch {
              /* sqlite mirror best-effort */
            }
          } else {
            const result = upsertOpportunityForOrg(org.orgId, liveItem, {
              actorUserId: org.actorUserId,
              stage: "new",
            });
            if (result.created) {
              created += 1;
              newIds.push(result.id);
            } else {
              updated += 1;
            }
          }
        } catch (err) {
          failed += 1;
          console.error(
            "[bidora] bulk upsert failed",
            item.externalId,
            err instanceof Error ? err.message : err,
          );
        }
      }),
    );
  }

  let analyzeQueued = 0;
  if (opts.queueAnalysis !== false && newIds.length > 0) {
    try {
      const { queueOpportunityAnalyses } = await import(
        "@/lib/opportunities/opportunity-analyze"
      );
      analyzeQueued = await queueOpportunityAnalyses(org.orgId, newIds);
    } catch (err) {
      console.error(
        "[bidora] queue opportunity analyses failed",
        err instanceof Error ? err.message : err,
      );
    }
  }

  return {
    created,
    updated,
    failed,
    scanned: bulk.scanned,
    matchedTotal: bulk.matchedTotal,
    imported: created + updated,
    analyzeQueued,
    source: "bulk_csv",
    bytesCovered: bulk.bytesCovered,
    fileBytes: bulk.fileBytes,
    limit,
  };
}

/** List Neon org ids for daily fan-out sync. */
export async function listNeonOrgIdsForSync(): Promise<
  { id: string; name: string; slug: string }[]
> {
  const { neonOpportunitiesEnabled } = await import(
    "@/lib/db/neon-opportunities"
  );
  if (!neonOpportunitiesEnabled()) return [];
  const { neon } = await import("@neondatabase/serverless");
  const { resolveWorkingPostgresUrl } = await import("@/lib/db/postgres-url");
  const url = await resolveWorkingPostgresUrl();
  if (!url) return [];
  const sql = neon(url);
  const rows = await sql`select id, name, slug from orgs order by created_at asc nulls last limit 200`;
  return (rows as { id: string; name: string; slug: string }[]).map((r) => ({
    id: String(r.id),
    name: String(r.name || "Workspace"),
    slug: String(r.slug || r.id),
  }));
}
