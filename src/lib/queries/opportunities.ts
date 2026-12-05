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

/** Prefer Neon so Pipeline matches Discover across Vercel instances. */
export async function listPipelineOpportunitiesDurable(orgId: string) {
  const sqliteRows = listPipelineOpportunities(orgId);
  const {
    neonOpportunitiesEnabled,
    listNeonOpportunitiesForOrg,
    promoteSqliteOpportunitiesToNeon,
  } = await import("@/lib/db/neon-opportunities");
  if (neonOpportunitiesEnabled()) {
    try {
      let neonRows = await listNeonOpportunitiesForOrg(orgId);
      if (neonRows.length === 0 && sqliteRows.length > 0) {
        const promoted = await promoteSqliteOpportunitiesToNeon(
          orgId,
          sqliteRows,
        );
        if (promoted > 0) {
          neonRows = await listNeonOpportunitiesForOrg(orgId);
        }
      }
      const filtered = neonRows.filter((r) => !r.dismissedAt);
      if (filtered.length > 0) return sortPipelineRows(filtered);
      // Neon empty and this instance has SQLite rows — show them rather than blank.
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
  const {
    neonOpportunitiesEnabled,
    listNeonOpportunitiesForOrg,
    promoteSqliteOpportunitiesToNeon,
  } = await import("@/lib/db/neon-opportunities");
  if (neonOpportunitiesEnabled()) {
    try {
      let neonRows = await listNeonOpportunitiesForOrg(orgId);
      if (neonRows.length === 0) {
        const sqliteAll = db
          .select()
          .from(opportunities)
          .where(eq(opportunities.orgId, orgId))
          .all();
        if (sqliteAll.length > 0) {
          const promoted = await promoteSqliteOpportunitiesToNeon(
            orgId,
            sqliteAll,
          );
          if (promoted > 0) {
            neonRows = await listNeonOpportunitiesForOrg(orgId);
          } else {
            return scoreAndFilterDiscoverRows(orgId, sqliteAll, filters);
          }
        }
      }
      if (neonRows.length > 0) {
        return scoreAndFilterDiscoverRows(orgId, neonRows, filters);
      }
    } catch (err) {
      console.error(
        "[bidora] neon discover list failed; falling back to SQLite",
        err instanceof Error ? err.message : err,
      );
    }
  }
  return listDiscoverOpportunities(orgId, filters);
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
