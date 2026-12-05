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
    .all()
    .filter((r) => filters.includeDismissed || !r.dismissedAt)
    .filter((r) => !filters.sourceId || r.sourceId === filters.sourceId);

  return rows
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
      return { ...r, matchScore: match.score, matchHits: match.hits, matchMode: match.mode };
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
