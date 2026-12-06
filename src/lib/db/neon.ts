/**
 * Neon Postgres connection + schema bootstrap.
 *
 * Bidora’s request path still uses the sync SQLite drizzle client by default.
 * When a Postgres URL is available (Neon / Vercel), this module:
 *  - probes connectivity (for Integrations / evidence)
 *  - applies idempotent DDL so the durable DB is ready for cutover
 *
 * Set on Vercel:
 *   DATABASE_URL=postgresql://… (Neon pooled URI preferred)
 *   DATABASE_DRIVER=postgres   (marks production preference; see DEPLOYMENT.md)
 *
 * Also accepts Neon integration fallbacks: POSTGRES_URL, DATABASE_URL_UNPOOLED, PG*.
 */
import { neon } from "@neondatabase/serverless";
import {
  listPostgresUrlCandidates,
  postgresHostOf,
  rememberWorkingPostgresUrl,
  resolvePostgresUrl,
  resolveWorkingPostgresUrl,
} from "./postgres-url";

export type NeonProbeResult = {
  configured: boolean;
  ok: boolean;
  latencyMs: number | null;
  detail: string;
  host: string | null;
};

export function neonConfigured(): boolean {
  return listPostgresUrlCandidates().length > 0;
}

export function prefersPostgresDriver(): boolean {
  return (process.env.DATABASE_DRIVER || "").toLowerCase() === "postgres";
}

/** Safe connectivity check — never logs credentials. */
export async function probeNeonConnection(): Promise<NeonProbeResult> {
  const candidates = listPostgresUrlCandidates();
  if (candidates.length === 0) {
    return {
      configured: false,
      ok: false,
      latencyMs: null,
      detail: "No postgres/postgresql URI in DATABASE_URL / Neon env vars",
      host: null,
    };
  }
  const started = Date.now();
  let lastErr = "Neon probe failed";
  for (const url of candidates) {
    try {
      const sql = neon(url);
      const rows = await sql`select 1::int as ok`;
      const ok =
        Array.isArray(rows) && Number((rows[0] as { ok?: number })?.ok) === 1;
      if (ok) {
        rememberWorkingPostgresUrl(url);
        return {
          configured: true,
          ok: true,
          latencyMs: Date.now() - started,
          detail:
            candidates.length > 1
              ? `Neon/Postgres reachable (${candidates.length} URL candidates tried)`
              : "Neon/Postgres responded to select 1",
          host: postgresHostOf(url),
        };
      }
      lastErr = "Unexpected probe response";
    } catch (err) {
      lastErr =
        err instanceof Error ? err.message.slice(0, 200) : "Neon probe failed";
    }
  }
  return {
    configured: true,
    ok: false,
    latencyMs: Date.now() - started,
    detail: lastErr,
    host: postgresHostOf(resolvePostgresUrl()),
  };
}

/**
 * Idempotent core tables for durable cutover.
 * Mirrors the SQLite migrate essentials; expand as the async query layer lands.
 */
export async function ensureNeonSchema(): Promise<{
  ok: boolean;
  detail: string;
}> {
  const url = await resolveWorkingPostgresUrl();
  if (!url) {
    return { ok: false, detail: "No postgres DATABASE_URL" };
  }
  try {
    const sql = neon(url);
    await sql`create table if not exists schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    )`;
    await sql`create table if not exists orgs (
      id text primary key,
      name text not null,
      slug text unique,
      created_at timestamptz not null default now()
    )`;
    await sql`create table if not exists users (
      id text primary key,
      email text not null unique,
      full_name text,
      password_hash text,
      created_at timestamptz not null default now()
    )`;
    await sql`create table if not exists org_members (
      id text primary key,
      org_id text not null references orgs(id),
      user_id text not null references users(id),
      role text not null,
      office_id text,
      status text not null default 'active',
      created_at timestamptz not null default now()
    )`;
    await sql`create table if not exists opportunity_sources (
      id text primary key,
      name text not null,
      base_url text
    )`;
    await sql`insert into opportunity_sources (id, name, base_url)
      values ('sam_gov', 'SAM.gov', 'https://sam.gov')
      on conflict (id) do nothing`;
    await sql`insert into opportunity_sources (id, name, base_url)
      values ('manual', 'Manual / Invited', null)
      on conflict (id) do nothing`;
    await sql`create table if not exists opportunities (
      id text primary key,
      org_id text not null references orgs(id),
      source_id text not null,
      external_id text,
      title text not null,
      agency text,
      location text,
      due_at text,
      posted_at text,
      naics text,
      psc text,
      summary text,
      stage text not null default 'new',
      owner_member_id text,
      fit_score double precision,
      notice_type text,
      solicitation_number text,
      source_url text,
      estimated_value double precision,
      set_aside text,
      is_synthetic boolean not null default false,
      dismissed_at text,
      saved_at text,
      created_at text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      updated_at text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )`;
    await sql`alter table opportunities add column if not exists source_url text`;
    await sql`create index if not exists opportunities_org_idx on opportunities(org_id)`;
    await sql`create unique index if not exists opportunities_org_source_ext
      on opportunities(org_id, source_id, external_id)`;
    await sql`create index if not exists opportunities_org_posted_idx
      on opportunities(org_id, posted_at desc nulls last)`;
    await sql`create index if not exists opportunities_org_stage_due_idx
      on opportunities(org_id, stage, due_at)`;
    await sql`create index if not exists opportunities_org_synthetic_idx
      on opportunities(org_id, is_synthetic)`;
    await sql`insert into schema_migrations (id) values ('neon_core_v1')
      on conflict (id) do nothing`;
    await sql`insert into schema_migrations (id) values ('neon_opportunities_v2')
      on conflict (id) do nothing`;
    await sql`insert into schema_migrations (id) values ('neon_opportunities_v3_indexes')
      on conflict (id) do nothing`;
    return {
      ok: true,
      detail:
        "Neon schema ensured (neon_core_v1 + neon_opportunities_v2 + v3_indexes)",
    };
  } catch (err) {
    return {
      ok: false,
      detail: err instanceof Error ? err.message.slice(0, 240) : "schema ensure failed",
    };
  }
}
