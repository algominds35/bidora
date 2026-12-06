import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  documents,
  jobs,
  opportunities,
  opportunityEvents,
  opportunityRequirements,
  searchProfiles,
} from "@/lib/db/schema";
import { opportunityContentText } from "@/lib/analysis/opportunity-brief";
import {
  opportunityMatchesFilters,
  profileToFilters,
  scoreOpportunityMatch,
} from "@/lib/opportunities/match";
import type { SearchProfileFilters } from "@/lib/opportunities/types";

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export function listPipelineOpportunities(orgId: string) {
  return db
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.orgId, orgId), isNull(opportunities.dismissedAt)),
    )
    .orderBy(desc(opportunities.dueAt))
    .all();
}

function sortPipelineRows<T extends { dueAt: string | null }>(rows: T[]) {
  return [...rows].sort((a, b) => {
    const da = a.dueAt || "";
    const db_ = b.dueAt || "";
    return db_.localeCompare(da);
  });
}

/** Saved pursuits only (not the full Discover inbox of stage=new). */
export function isPipelinePursuit(r: {
  stage: string;
  savedAt?: string | null;
  dismissedAt?: string | null;
}) {
  if (r.dismissedAt) return false;
  if (r.savedAt) return true;
  return r.stage !== "new";
}

/**
 * Demo Intelligence must read the instance SQLite seed rows (stable
 * `opp_sam_*_<orgId>` ids). Neon mints different primary keys for the same
 * DEMO-SAM-* notices, which made Open look broken on the hosted demo.
 */
export function listDemoIntelligenceOpportunities(orgId: string) {
  return listPipelineOpportunities(orgId)
    .filter(isPipelinePursuit)
    .sort((a, b) => (b.dueAt || "").localeCompare(a.dueAt || ""));
}

/** Prefer Neon so Pipeline matches Discover across Vercel instances. */
export async function listPipelineOpportunitiesDurable(orgId: string) {
  const sqliteRows = listPipelineOpportunities(orgId).filter(isPipelinePursuit);
  const {
    neonOpportunitiesEnabled,
    listNeonOpportunitiesForOrg,
    promoteSqliteOpportunitiesToNeon,
  } = await import("@/lib/db/neon-opportunities");
  if (neonOpportunitiesEnabled()) {
    try {
      let neonRows = await listNeonOpportunitiesForOrg(orgId);
      // Promote any local saved/triage rows so Pipeline isn't blank after Save on SQLite-only Sync.
      const localSaved = listPipelineOpportunities(orgId).filter(isPipelinePursuit);
      if (localSaved.length > 0) {
        const neonSavedIds = new Set(
          neonRows
            .filter(isPipelinePursuit)
            .map((r) => `${r.sourceId}:${r.externalId}`),
        );
        const missing = localSaved.filter(
          (r) => !neonSavedIds.has(`${r.sourceId}:${r.externalId}`),
        );
        if (missing.length > 0) {
          await promoteSqliteOpportunitiesToNeon(orgId, missing);
          neonRows = await listNeonOpportunitiesForOrg(orgId);
        }
      } else if (neonRows.length === 0 && sqliteRows.length > 0) {
        await promoteSqliteOpportunitiesToNeon(orgId, sqliteRows);
        neonRows = await listNeonOpportunitiesForOrg(orgId);
      }
      const filtered = neonRows.filter(isPipelinePursuit);
      if (filtered.length > 0) return sortPipelineRows(filtered);
      if (sqliteRows.length > 0) return sqliteRows;
      return sortPipelineRows(filtered);
    } catch (err) {
      console.error(
        "[bidora] neon pipeline list failed; falling back to SQLite",
        err instanceof Error ? err.message : err,
      );
    }
  }
  return sqliteRows;
}

function scoreAndFilterDiscoverRows<
  T extends {
    id: string;
    title: string;
    agency: string | null;
    location: string | null;
    summary: string | null;
    naics: string | null;
    psc: string | null;
    setAside: string | null;
    estimatedValue: number | null;
    noticeType: string | null;
    dismissedAt: string | null;
    sourceId: string;
    stage?: string;
    dueAt?: string | null;
    fitScore?: number | null;
    isSynthetic?: boolean;
    externalId?: string | null;
  },
>(
  orgId: string,
  rows: T[],
  filters: SearchProfileFilters & {
    includeDismissed?: boolean;
    sourceId?: string;
  },
) {
  return rows
    .filter((r) => filters.includeDismissed || !r.dismissedAt)
    .filter((r) => !filters.sourceId || r.sourceId === filters.sourceId)
    .map((r) => {
      const matchable = {
        title: r.title,
        agency: r.agency,
        location: r.location,
        summary: r.summary,
        naics: parseJsonArray(r.naics),
        psc: parseJsonArray(r.psc),
        setAside: r.setAside,
        estimatedValue: r.estimatedValue,
        noticeType: r.noticeType,
        contentText: opportunityContentText(orgId, r.id),
      };
      const match = scoreOpportunityMatch(matchable, filters);
      return {
        ...r,
        matchScore: match.score,
        matchHits: match.hits,
        matchMode: match.mode,
      };
    })
    .filter((r) =>
      opportunityMatchesFilters(
        {
          title: r.title,
          agency: r.agency,
          location: r.location,
          summary: r.summary,
          naics: parseJsonArray(r.naics),
          psc: parseJsonArray(r.psc),
          setAside: r.setAside,
          estimatedValue: r.estimatedValue,
          noticeType: r.noticeType,
          contentText: opportunityContentText(orgId, r.id),
        },
        filters,
        filters.keywords || filters.naics?.length || filters.states?.length
          ? 20
          : 0,
      ),
    );
}

export function listDiscoverOpportunities(
  orgId: string,
  filters: SearchProfileFilters & {
    includeDismissed?: boolean;
    sourceId?: string;
  } = {},
) {
  const rows = db
    .select()
    .from(opportunities)
    .where(eq(opportunities.orgId, orgId))
    .orderBy(desc(opportunities.postedAt))
    .all();

  return scoreAndFilterDiscoverRows(orgId, rows, filters);
}

/** Prefer Neon durable store when DATABASE_URL points at Postgres. */
export async function listDiscoverOpportunitiesDurable(
  orgId: string,
  filters: SearchProfileFilters & {
    includeDismissed?: boolean;
    sourceId?: string;
  } = {},
) {
  const page = await listDiscoverOpportunitiesPageDurable(orgId, filters, {
    page: 1,
    pageSize: 10_000,
  });
  return page.rows;
}

export type DiscoverPageResult = {
  rows: ReturnType<typeof scoreAndFilterDiscoverRows>;
  total: number;
  page: number;
  pageSize: number;
  live: number;
  synthetic: number;
};

/**
 * Server-side Discover page (default 50). When keyword/state/naics filters are
 * active, scores in memory over a larger Neon window then slices — still no
 * SAM.gov API calls for customer search.
 */
export async function listDiscoverOpportunitiesPageDurable(
  orgId: string,
  filters: SearchProfileFilters & {
    includeDismissed?: boolean;
    sourceId?: string;
  } = {},
  paging: {
    page?: number;
    pageSize?: number;
    source?: "live" | "demo";
  } = {},
): Promise<DiscoverPageResult> {
  const {
    DISCOVER_PAGE_SIZE,
    neonOpportunitiesEnabled,
    listNeonOpportunitiesForOrg,
    listNeonOpportunitiesPageForOrg,
    countNeonOpportunitiesForOrg,
    promoteSqliteOpportunitiesToNeon,
  } = await import("@/lib/db/neon-opportunities");

  const pageSize = Math.min(
    Math.max(paging.pageSize ?? DISCOVER_PAGE_SIZE, 1),
    100,
  );
  const page = Math.max(paging.page ?? 1, 1);
  const offset = (page - 1) * pageSize;
  const hasStructuredFilters = Boolean(
    (filters.keywords && filters.keywords.trim()) ||
      filters.naics?.length ||
      filters.states?.length,
  );

  if (neonOpportunitiesEnabled()) {
    try {
      // Heal empty Neon from this instance's SQLite once.
      const counts = await countNeonOpportunitiesForOrg(orgId);
      if (counts.total === 0) {
        const sqliteAll = db
          .select()
          .from(opportunities)
          .where(eq(opportunities.orgId, orgId))
          .all();
        if (sqliteAll.length > 0) {
          await promoteSqliteOpportunitiesToNeon(orgId, sqliteAll);
        }
      }

      if (hasStructuredFilters) {
        // Filters need Match scoring — pull a bounded working set, filter, page.
        const neonRows = await listNeonOpportunitiesForOrg(orgId);
        let scored = scoreAndFilterDiscoverRows(orgId, neonRows, filters);
        if (paging.source === "live") {
          scored = scored.filter((r) => !r.isSynthetic);
        } else if (paging.source === "demo") {
          scored = scored.filter((r) => r.isSynthetic);
        }
        const total = scored.length;
        const live = scored.filter((r) => !r.isSynthetic).length;
        const synthetic = total - live;
        return {
          rows: scored.slice(offset, offset + pageSize),
          total,
          page,
          pageSize,
          live,
          synthetic,
        };
      }

      const { rows, total } = await listNeonOpportunitiesPageForOrg(orgId, {
        limit: pageSize,
        offset,
        source: paging.source,
      });
      const tallies = await countNeonOpportunitiesForOrg(orgId);
      const scored = scoreAndFilterDiscoverRows(orgId, rows, filters);
      return {
        rows: scored,
        total: paging.source ? total : tallies.total,
        page,
        pageSize,
        live: tallies.live,
        synthetic: tallies.synthetic,
      };
    } catch (err) {
      console.error(
        "[bidora] neon discover page failed; falling back to SQLite",
        err instanceof Error ? err.message : err,
      );
    }
  }

  let all = listDiscoverOpportunities(orgId, filters);
  if (paging.source === "live") all = all.filter((r) => !r.isSynthetic);
  if (paging.source === "demo") all = all.filter((r) => r.isSynthetic);
  const live = all.filter((r) => !r.isSynthetic).length;
  return {
    rows: all.slice(offset, offset + pageSize),
    total: all.length,
    page,
    pageSize,
    live,
    synthetic: all.length - live,
  };
}

export function getOpportunity(orgId: string, id: string) {
  return (
    db
      .select()
      .from(opportunities)
      .where(and(eq(opportunities.id, id), eq(opportunities.orgId, orgId)))
      .get() ?? null
  );
}

export function listOpportunityDocuments(orgId: string, opportunityId: string) {
  return db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.orgId, orgId),
        eq(documents.opportunityId, opportunityId),
      ),
    )
    .orderBy(desc(documents.createdAt))
    .all();
}

export function listOpportunityRequirements(orgId: string, opportunityId: string) {
  return db
    .select()
    .from(opportunityRequirements)
    .where(
      and(
        eq(opportunityRequirements.orgId, orgId),
        eq(opportunityRequirements.opportunityId, opportunityId),
      ),
    )
    .all();
}

export function listOpportunityEvents(orgId: string, opportunityId: string) {
  return db
    .select()
    .from(opportunityEvents)
    .where(
      and(
        eq(opportunityEvents.orgId, orgId),
        eq(opportunityEvents.opportunityId, opportunityId),
      ),
    )
    .orderBy(desc(opportunityEvents.occurredAt))
    .all();
}

export function listOpportunityJobs(orgId: string, opportunityId: string) {
  const docs = listOpportunityDocuments(orgId, opportunityId);
  const docIds = new Set(docs.map((d) => d.id));
  return db
    .select()
    .from(jobs)
    .where(eq(jobs.orgId, orgId))
    .orderBy(desc(jobs.createdAt))
    .all()
    .filter((j) => {
      try {
        const ref = JSON.parse(j.inputRef || "{}") as {
          opportunityId?: string;
          documentId?: string;
        };
        return (
          ref.opportunityId === opportunityId ||
          (ref.documentId != null && docIds.has(ref.documentId))
        );
      } catch {
        return false;
      }
    });
}

export function listSearchProfiles(orgId: string) {
  return db
    .select()
    .from(searchProfiles)
    .where(eq(searchProfiles.orgId, orgId))
    .orderBy(desc(searchProfiles.updatedAt))
    .all();
}

export function getSearchProfile(orgId: string, id: string) {
  return db
    .select()
    .from(searchProfiles)
    .where(and(eq(searchProfiles.id, id), eq(searchProfiles.orgId, orgId)))
    .get();
}

export function stageCounts(orgId: string) {
  const rows = db
    .select({
      stage: opportunities.stage,
      count: sql<number>`count(*)`,
    })
    .from(opportunities)
    .where(
      and(eq(opportunities.orgId, orgId), isNull(opportunities.dismissedAt)),
    )
    .groupBy(opportunities.stage)
    .all();
  const out: Record<string, number> = {};
  for (const r of rows) out[r.stage] = Number(r.count);
  return out;
}

export { profileToFilters };
