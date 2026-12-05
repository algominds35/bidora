import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/**
 * Idempotent SQLite bootstrap for Phase 1.
 * Schema mirrors DATABASE_SCHEMA.md (Postgres-oriented); this file is the
 * local fallback when Docker/Postgres is unavailable.
 */
function resolveSqlitePath(): string {
  const raw = process.env.DATABASE_URL || "file:./data/bidora.sqlite";
  const filePath = raw.startsWith("file:") ? raw.slice("file:".length) : raw;
  const absolute = path.isAbsolute(filePath)
    ? filePath
    : path.join(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  return absolute;
}

const sql = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  brand_display_name TEXT,
  uei TEXT,
  cage_code TEXT,
  primary_naics TEXT,
  certifications TEXT,
  disciplines TEXT,
  stripe_customer_id TEXT,
  plan_status TEXT NOT NULL DEFAULT 'trialing',
  onboarding_completed_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS org_offices (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT,
  state TEXT,
  country TEXT DEFAULT 'US',
  is_hq INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  password_hash TEXT,
  auth_provider TEXT NOT NULL DEFAULT 'local',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS org_members (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'contributor',
  office_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS org_members_org_user ON org_members(org_id, user_id);
CREATE INDEX IF NOT EXISTS org_members_user ON org_members(user_id);

CREATE TABLE IF NOT EXISTS org_invites (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'contributor',
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS opportunity_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES opportunity_sources(id),
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  agency TEXT,
  location TEXT,
  posted_at TEXT,
  due_at TEXT,
  naics TEXT,
  set_aside TEXT,
  estimated_value REAL,
  raw_metadata TEXT,
  summary TEXT,
  stage TEXT NOT NULL DEFAULT 'new',
  owner_member_id TEXT,
  fit_score REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS opportunities_org_source_ext
  ON opportunities(org_id, source_id, external_id);
CREATE INDEX IF NOT EXISTS opportunities_org_stage_due
  ON opportunities(org_id, stage, due_at);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  owner_client TEXT,
  location_city TEXT,
  location_state TEXT,
  completion_year INTEGER,
  construction_cost REAL,
  firm_fee REAL,
  firm_role TEXT,
  typology TEXT,
  disciplines TEXT,
  scope_summary TEXT,
  relevance_tags TEXT,
  sf330_profile_code TEXT,
  completeness_score REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS projects_org_completeness
  ON projects(org_id, completeness_score);

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT,
  full_name TEXT NOT NULL,
  title TEXT,
  office_id TEXT,
  years_experience REAL,
  years_with_firm REAL,
  licenses TEXT,
  disciplines TEXT,
  resume_summary TEXT,
  education TEXT,
  employment_history TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT REFERENCES opportunities(id),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  form_type TEXT NOT NULL DEFAULT 'sf330',
  due_at TEXT,
  created_by TEXT NOT NULL,
  submitted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES orgs(id) ON DELETE CASCADE,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  meta TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subscriptions (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT,
  price_id TEXT,
  seat_quantity INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'trialing',
  current_period_end TEXT
);
`;

const dbPath = resolveSqlitePath();
const db = new Database(dbPath);
db.exec(sql);
db.close();
console.log(`Migrated SQLite database at ${dbPath}`);
