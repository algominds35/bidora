/**
 * Durable opportunities read/write on Neon when DATABASE_DRIVER=postgres.
 * Keeps Discover + SAM sync shared across Vercel instances (unlike /tmp SQLite).
 */
import { and, eq } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { nanoid } from "nanoid";
import type { NormalizedOpportunity } from "@/lib/integrations/procurement/types";
import { db } from "@/lib/db";
import { opportunities, opportunitySources, orgs } from "@/lib/db/schema";
import { ensureNeonSchema, neonConfigured } from "./neon";
import { resolveWorkingPostgresUrl } from "./postgres-url";

export type NeonOpportunityRow = {
  id: string;
  orgId: string;
  sourceId: string;
  externalId: string;
  title: string;
  agency: string | null;
  location: string | null;
  postedAt: string | null;
  dueAt: string | null;
  naics: string | null;
  psc: string | null;
  setAside: string | null;
  estimatedValue: number | null;
  summary: string | null;
  stage: string;
  ownerMemberId: string | null;
  fitScore: number | null;
  noticeType: string | null;
  solicitationNumber: string | null;
  sourceUrl: string | null;
  isSynthetic: boolean;
  dismissedAt: string | null;
  savedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/**
 * Prefer Neon for opportunity Sync/Discover/Save/Pipeline whenever a Postgres
 * DATABASE_URL (or Neon integration fallback) is set. Do not require
 * DATABASE_DRIVER — forgetting that flag was leaving Discover on one /tmp
 * SQLite instance and Pipeline on another.
 */
export function neonOpportunitiesEnabled(): boolean {
  return neonConfigured();
}

async function sqlClient() {
  const url = await resolveWorkingPostgresUrl();
  if (!url) throw new Error("DATABASE_URL missing for Neon opportunities");
  return neon(url);
}

function mapRow(r: Record<string, unknown>): NeonOpportunityRow {
  return {
    id: String(r.id),
    orgId: String(r.org_id),
    sourceId: String(r.source_id),
    externalId: String(r.external_id ?? ""),
    title: String(r.title),
    agency: r.agency != null ? String(r.agency) : null,
    location: r.location != null ? String(r.location) : null,
    postedAt: r.posted_at != null ? String(r.posted_at) : null,
    dueAt: r.due_at != null ? String(r.due_at) : null,
    naics: r.naics != null ? String(r.naics) : null,
    psc: r.psc != null ? String(r.psc) : null,
    setAside: r.set_aside != null ? String(r.set_aside) : null,
    estimatedValue:
      r.estimated_value != null ? Number(r.estimated_value) : null,
    summary: r.summary != null ? String(r.summary) : null,
    stage: String(r.stage || "new"),
    ownerMemberId:
      r.owner_member_id != null ? String(r.owner_member_id) : null,
    fitScore: r.fit_score != null ? Number(r.fit_score) : null,
    noticeType: r.notice_type != null ? String(r.notice_type) : null,
    solicitationNumber:
      r.solicitation_number != null ? String(r.solicitation_number) : null,
    sourceUrl: r.source_url != null ? String(r.source_url) : null,
    isSynthetic: Boolean(r.is_synthetic),
    dismissedAt: r.dismissed_at != null ? String(r.dismissed_at) : null,
    savedAt: r.saved_at != null ? String(r.saved_at) : null,
    createdAt: String(r.created_at ?? new Date().toISOString()),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

/** Ensure org + sources exist so opportunity FKs succeed. */
export async function ensureNeonOrgScaffold(input: {
  orgId: string;
  orgName?: string;
  orgSlug?: string;
}): Promise<void> {
  const schema = await ensureNeonSchema();
  if (!schema.ok) throw new Error(schema.detail);

  const sql = await sqlClient();
  const name = input.orgName || "Workspace";
  const slug = input.orgSlug || `org-${input.orgId.slice(0, 8)}`;

  await sql`
    insert into orgs (id, name, slug)
    values (${input.orgId}, ${name}, ${slug})
    on conflict (id) do update set name = excluded.name
  `;
  await sql`
    insert into opportunity_sources (id, name, base_url)
    values ('sam_gov', 'SAM.gov', 'https://sam.gov')
    on conflict (id) do nothing
  `;
  await sql`
    insert into opportunity_sources (id, name, base_url)
    values ('manual', 'Manual / Invited', null)
    on conflict (id) do nothing
  `;
}

export async function listNeonOpportunitiesForOrg(
  orgId: string,
): Promise<NeonOpportunityRow[]> {
  const sql = await sqlClient();
  const rows = await sql`
    select *
    from opportunities
    where org_id = ${orgId}
    order by posted_at desc nulls last, created_at desc
  `;
  return (rows as Record<string, unknown>[]).map(mapRow);
}

export const DISCOVER_PAGE_SIZE = 50;

export type NeonListPageOptions = {
  limit?: number;
  offset?: number;
  /** live = non-synthetic, demo = synthetic only */
  source?: "live" | "demo";
};

/** Server-side page of opportunities (default 50) + total count for Discover. */
export async function listNeonOpportunitiesPageForOrg(
  orgId: string,
  opts: NeonListPageOptions = {},
): Promise<{ rows: NeonOpportunityRow[]; total: number }> {
  const sql = await sqlClient();
  const limit = Math.min(Math.max(opts.limit ?? DISCOVER_PAGE_SIZE, 1), 100);
  const offset = Math.max(opts.offset ?? 0, 0);

  let total = 0;
  let rows: Record<string, unknown>[] = [];

  if (opts.source === "live") {
    const countRows = await sql`
      select count(*)::int as n from opportunities
      where org_id = ${orgId} and is_synthetic = false
    `;
    total = Number((countRows[0] as { n: number } | undefined)?.n || 0);
    rows = (await sql`
      select * from opportunities
      where org_id = ${orgId} and is_synthetic = false
      order by posted_at desc nulls last, created_at desc
      limit ${limit} offset ${offset}
    `) as Record<string, unknown>[];
  } else if (opts.source === "demo") {
    const countRows = await sql`
      select count(*)::int as n from opportunities
      where org_id = ${orgId} and is_synthetic = true
    `;
    total = Number((countRows[0] as { n: number } | undefined)?.n || 0);
    rows = (await sql`
      select * from opportunities
      where org_id = ${orgId} and is_synthetic = true
      order by posted_at desc nulls last, created_at desc
      limit ${limit} offset ${offset}
    `) as Record<string, unknown>[];
  } else {
    const countRows = await sql`
      select count(*)::int as n from opportunities where org_id = ${orgId}
    `;
    total = Number((countRows[0] as { n: number } | undefined)?.n || 0);
    rows = (await sql`
      select * from opportunities
      where org_id = ${orgId}
      order by posted_at desc nulls last, created_at desc
      limit ${limit} offset ${offset}
    `) as Record<string, unknown>[];
  }

  return { rows: rows.map(mapRow), total };
}

export async function countNeonOpportunitiesForOrg(
  orgId: string,
): Promise<{ total: number; live: number; synthetic: number }> {
  const sql = await sqlClient();
  const rows = await sql`
    select
      count(*)::int as total,
      count(*) filter (where is_synthetic = false)::int as live,
      count(*) filter (where is_synthetic = true)::int as synthetic
    from opportunities
    where org_id = ${orgId}
  `;
  const r = (rows[0] || {}) as {
    total?: number;
    live?: number;
    synthetic?: number;
  };
  return {
    total: Number(r.total || 0),
    live: Number(r.live || 0),
    synthetic: Number(r.synthetic || 0),
  };
}

export async function upsertNeonOpportunityForOrg(
  orgId: string,
  item: NormalizedOpportunity,
  opts?: { stage?: string },
): Promise<{ id: string; created: boolean; duplicate: boolean }> {
  const sql = await sqlClient();
  const now = new Date().toISOString();
  const stage = opts?.stage || "new";
  const naics = JSON.stringify(item.naics ?? []);
  const psc = JSON.stringify(item.psc ?? []);
  const isSynthetic = Boolean(item.isSynthetic);

  const existing = await sql`
    select id from opportunities
    where org_id = ${orgId}
      and source_id = ${item.sourceId}
      and external_id = ${item.externalId}
    limit 1
  `;
  const existingId =
    Array.isArray(existing) && existing[0]
      ? String((existing[0] as { id: string }).id)
      : null;

  if (existingId) {
    await sql`
      update opportunities set
        title = ${item.title},
        agency = ${item.agency ?? null},
        location = ${item.location ?? null},
        posted_at = ${item.postedAt ?? null},
        due_at = ${item.dueAt ?? null},
        naics = ${naics},
        psc = ${psc},
        set_aside = ${item.setAside ?? null},
        estimated_value = ${item.estimatedValue ?? null},
        summary = ${item.summary ?? null},
        notice_type = ${item.noticeType ?? null},
        solicitation_number = ${item.solicitationNumber ?? null},
        source_url = ${item.sourceUrl ?? null},
        is_synthetic = ${isSynthetic},
        updated_at = ${now}
      where id = ${existingId}
    `;
    return { id: existingId, created: false, duplicate: true };
  }

  const id = nanoid();
  // saved_at stays null on Sync ingest — only Save-to-Pipeline sets it.
  await sql`
    insert into opportunities (
      id, org_id, source_id, external_id, title, agency, location,
      posted_at, due_at, naics, psc, set_aside, estimated_value, summary,
      stage, notice_type, solicitation_number, source_url, is_synthetic,
      saved_at, created_at, updated_at
    ) values (
      ${id}, ${orgId}, ${item.sourceId}, ${item.externalId}, ${item.title},
      ${item.agency ?? null}, ${item.location ?? null},
      ${item.postedAt ?? null}, ${item.dueAt ?? null}, ${naics}, ${psc},
      ${item.setAside ?? null}, ${item.estimatedValue ?? null},
      ${item.summary ?? null}, ${stage}, ${item.noticeType ?? null},
      ${item.solicitationNumber ?? null}, ${item.sourceUrl ?? null},
      ${isSynthetic}, ${null}, ${now}, ${now}
    )
  `;
  return { id, created: true, duplicate: false };
}

/** Mark a notice as saved into the BD pipeline (Triage by default). */
export async function saveNeonOpportunityToPipeline(
  orgId: string,
  opportunityId: string,
  opts: { stage: string; ownerMemberId: string | null },
): Promise<boolean> {
  const sql = await sqlClient();
  const now = new Date().toISOString();
  const updated = await sql`
    update opportunities set
      stage = ${opts.stage},
      saved_at = ${now},
      dismissed_at = null,
      owner_member_id = ${opts.ownerMemberId},
      updated_at = ${now}
    where id = ${opportunityId} and org_id = ${orgId}
    returning id
  `;
  return Array.isArray(updated) && updated.length > 0;
}

export type NeonSaveSnapshot = {
  sourceId: string;
  externalId: string;
  title: string;
  agency?: string | null;
  location?: string | null;
  dueAt?: string | null;
  noticeType?: string | null;
  summary?: string | null;
  isSynthetic?: boolean;
};

/**
 * Upsert by (org, source, externalId) then mark Triage. Used when Discover
 * only has a SQLite row id that does not exist in Neon yet.
 */
export async function upsertNeonOpportunityToPipeline(
  orgId: string,
  snapshot: NeonSaveSnapshot,
  opts: { stage: string; ownerMemberId: string | null },
): Promise<{ id: string }> {
  const item: NormalizedOpportunity = {
    sourceId: snapshot.sourceId || "sam_gov",
    externalId: snapshot.externalId,
    title: snapshot.title,
    agency: snapshot.agency ?? null,
    location: snapshot.location ?? null,
    dueAt: snapshot.dueAt ?? null,
    noticeType: snapshot.noticeType ?? null,
    summary: snapshot.summary ?? null,
    isSynthetic: Boolean(snapshot.isSynthetic),
    naics: [],
    psc: [],
  };
  const upserted = await upsertNeonOpportunityForOrg(orgId, item, {
    stage: opts.stage,
  });
  await saveNeonOpportunityToPipeline(orgId, upserted.id, opts);
  return { id: upserted.id };
}

export async function dismissNeonOpportunity(
  orgId: string,
  opportunityId: string,
): Promise<boolean> {
  const sql = await sqlClient();
  const now = new Date().toISOString();
  const updated = await sql`
    update opportunities set
      dismissed_at = ${now},
      updated_at = ${now}
    where id = ${opportunityId} and org_id = ${orgId}
    returning id
  `;
  return Array.isArray(updated) && updated.length > 0;
}

export async function updateNeonOpportunityStage(
  orgId: string,
  opportunityId: string,
  stage: string,
): Promise<boolean> {
  const sql = await sqlClient();
  const now = new Date().toISOString();
  const updated = await sql`
    update opportunities set
      stage = ${stage},
      updated_at = ${now}
    where id = ${opportunityId} and org_id = ${orgId}
    returning id
  `;
  return Array.isArray(updated) && updated.length > 0;
}

export type SqliteOpportunityMirror = {
  sourceId: string;
  externalId: string | null;
  title: string;
  agency: string | null;
  location: string | null;
  postedAt: string | null;
  dueAt: string | null;
  naics: string | null;
  psc: string | null;
  setAside: string | null;
  estimatedValue: number | null;
  summary: string | null;
  stage: string;
  noticeType: string | null;
  solicitationNumber: string | null;
  sourceUrl: string | null;
  isSynthetic: boolean;
  dismissedAt: string | null;
  savedAt: string | null;
  ownerMemberId: string | null;
};

/** Fetch one Neon opportunity by id for this org. */
export async function getNeonOpportunityById(
  orgId: string,
  opportunityId: string,
): Promise<NeonOpportunityRow | null> {
  const sql = await sqlClient();
  const rows = await sql`
    select * from opportunities
    where org_id = ${orgId} and id = ${opportunityId}
    limit 1
  `;
  const row = (rows as Record<string, unknown>[])[0];
  return row ? mapRow(row) : null;
}

/**
 * Mirror a Neon opportunity into this instance's SQLite so Assistant /
 * analysis engines (still SQLite-backed) can see Pipeline saves.
 */
/**
 * Map a pipeline/Neon opportunity id to the SQLite row Intelligence reads.
 * Neon upserts often mint a different primary key than the demo/seed SQLite
 * row for the same source+externalId — Open must use the SQLite id or the
 * analysis snapshot is null and the picker looks broken.
 */
export function sqliteOpportunityIdForPipelineRow(
  orgId: string,
  row: {
    id: string;
    sourceId?: string | null;
    externalId?: string | null;
  },
): string {
  const byId = db
    .select({ id: opportunities.id })
    .from(opportunities)
    .where(
      and(eq(opportunities.id, row.id), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (byId) return byId.id;

  if (row.sourceId && row.externalId) {
    const byExt = db
      .select({ id: opportunities.id })
      .from(opportunities)
      .where(
        and(
          eq(opportunities.orgId, orgId),
          eq(opportunities.sourceId, row.sourceId),
          eq(opportunities.externalId, row.externalId),
        ),
      )
      .get();
    if (byExt) return byExt.id;
  }

  return row.id;
}

/**
 * Ensure the opportunity exists in instance SQLite and return the id to use
 * for analysis (may differ from the Neon primary key when a seed row already
 * exists for the same SAM/external notice).
 */
export async function mirrorNeonOpportunityToSqlite(
  orgId: string,
  opportunityId: string,
): Promise<string | null> {
  const existing = db
    .select({ id: opportunities.id })
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (existing) return existing.id;

  const neonRow = await getNeonOpportunityById(orgId, opportunityId);
  if (!neonRow) return null;

  // Ensure FK targets exist on this SQLite instance.
  const org = db.select().from(orgs).where(eq(orgs.id, orgId)).get();
  if (!org) {
    db.insert(orgs)
      .values({
        id: orgId,
        name: "Workspace",
        slug: `org-${orgId.slice(0, 8)}`,
        planStatus: "trialing",
        isDemo: false,
      })
      .run();
  }
  try {
    db.insert(opportunitySources)
      .values({ id: "sam_gov", name: "SAM.gov", baseUrl: "https://sam.gov" })
      .run();
  } catch {
    /* exists */
  }
  try {
    db.insert(opportunitySources)
      .values({ id: "manual", name: "Manual / Invited", baseUrl: null })
      .run();
  } catch {
    /* exists */
  }

  const byExt = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.orgId, orgId),
        eq(opportunities.sourceId, neonRow.sourceId),
        eq(opportunities.externalId, neonRow.externalId),
      ),
    )
    .get();
  if (byExt) return byExt.id;

  db.insert(opportunities)
    .values({
      id: neonRow.id,
      orgId: neonRow.orgId,
      sourceId: neonRow.sourceId || "sam_gov",
      externalId: neonRow.externalId,
      title: neonRow.title,
      agency: neonRow.agency,
      location: neonRow.location,
      postedAt: neonRow.postedAt,
      dueAt: neonRow.dueAt,
      naics: neonRow.naics,
      psc: neonRow.psc,
      setAside: neonRow.setAside,
      estimatedValue: neonRow.estimatedValue,
      summary: neonRow.summary,
      stage: neonRow.stage || "new",
      ownerMemberId: neonRow.ownerMemberId,
      fitScore: neonRow.fitScore,
      noticeType: neonRow.noticeType,
      solicitationNumber: neonRow.solicitationNumber,
      sourceUrl: neonRow.sourceUrl,
      isSynthetic: neonRow.isSynthetic,
      dismissedAt: neonRow.dismissedAt,
      savedAt: neonRow.savedAt,
      createdAt: neonRow.createdAt,
      updatedAt: neonRow.updatedAt,
    })
    .run();
  return neonRow.id;
}

/**
 * Resolve any pipeline/URL opportunity id to the SQLite id Intelligence uses.
 */
export async function resolveSqliteOpportunityId(
  orgId: string,
  opportunityId: string,
): Promise<string | null> {
  const local = db
    .select({ id: opportunities.id })
    .from(opportunities)
    .where(
      and(eq(opportunities.id, opportunityId), eq(opportunities.orgId, orgId)),
    )
    .get();
  if (local) return local.id;

  if (!neonOpportunitiesEnabled()) return null;

  return mirrorNeonOpportunityToSqlite(orgId, opportunityId);
}

/**
 * Copy SQLite instance rows into Neon when durable DB is empty for this org.
 * Fixes Pipeline showing 0 while Discover still has /tmp Sync results.
 */
export async function promoteSqliteOpportunitiesToNeon(
  orgId: string,
  rows: SqliteOpportunityMirror[],
  orgMeta?: { orgName?: string; orgSlug?: string },
): Promise<number> {
  if (!rows.length) return 0;
  await ensureNeonOrgScaffold({
    orgId,
    orgName: orgMeta?.orgName,
    orgSlug: orgMeta?.orgSlug,
  });

  const sql = await sqlClient();
  let promoted = 0;
  for (const row of rows) {
    if (!row.externalId) continue;
    let naics: string[] = [];
    let psc: string[] = [];
    try {
      naics = row.naics ? (JSON.parse(row.naics) as string[]) : [];
    } catch {
      naics = [];
    }
    try {
      psc = row.psc ? (JSON.parse(row.psc) as string[]) : [];
    } catch {
      psc = [];
    }

    const upserted = await upsertNeonOpportunityForOrg(
      orgId,
      {
        sourceId: row.sourceId || "sam_gov",
        externalId: row.externalId,
        title: row.title,
        agency: row.agency,
        location: row.location,
        postedAt: row.postedAt,
        dueAt: row.dueAt,
        naics: Array.isArray(naics) ? naics.map(String) : [],
        psc: Array.isArray(psc) ? psc.map(String) : [],
        setAside: row.setAside,
        estimatedValue: row.estimatedValue,
        summary: row.summary,
        noticeType: row.noticeType,
        solicitationNumber: row.solicitationNumber,
        sourceUrl: row.sourceUrl,
        isSynthetic: Boolean(row.isSynthetic),
      },
      { stage: row.stage || "new" },
    );

    const now = new Date().toISOString();
    await sql`
      update opportunities set
        stage = ${row.stage || "new"},
        saved_at = ${row.savedAt},
        dismissed_at = ${row.dismissedAt},
        owner_member_id = ${row.ownerMemberId},
        updated_at = ${now}
      where id = ${upserted.id} and org_id = ${orgId}
    `;
    promoted += 1;
  }
  return promoted;
}
