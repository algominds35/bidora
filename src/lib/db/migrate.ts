import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/**
 * Idempotent SQLite bootstrap for Phase 1–2.
 * Schema mirrors DATABASE_SCHEMA.md (Postgres-oriented); this file is the
 * local fallback when Docker/Postgres is unavailable.
 */
export function resolveSqlitePath(): string {
  const raw = process.env.DATABASE_URL || "file:./data/bidora.sqlite";
  // Neon/Postgres URIs are not filesystem paths. Local SQLite is only a
  // mirror/fallback — never path.join() a postgresql:// string (that blows up
  // mkdirSync during Vercel build/runtime when VERCEL isn't set yet).
  const isPostgres =
    raw.startsWith("postgres://") || raw.startsWith("postgresql://");
  let filePath = isPostgres
    ? "./data/bidora.sqlite"
    : raw.startsWith("file:")
      ? raw.slice("file:".length)
      : raw;
  // Vercel/Lambda: only /tmp is writable
  if (
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.BIDORA_SQLITE_TMP === "1"
  ) {
    filePath = "/tmp/bidora.sqlite";
  }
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
  psc TEXT,
  set_aside TEXT,
  estimated_value REAL,
  raw_metadata TEXT,
  summary TEXT,
  stage TEXT NOT NULL DEFAULT 'new',
  owner_member_id TEXT,
  fit_score REAL,
  notice_type TEXT,
  solicitation_number TEXT,
  source_url TEXT,
  is_synthetic INTEGER NOT NULL DEFAULT 0,
  amendment_of_external_id TEXT,
  dismissed_at TEXT,
  saved_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS opportunities_org_source_ext
  ON opportunities(org_id, source_id, external_id);
CREATE INDEX IF NOT EXISTS opportunities_org_stage_due
  ON opportunities(org_id, stage, due_at);

CREATE TABLE IF NOT EXISTS search_profiles (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  disciplines TEXT,
  keywords TEXT,
  states TEXT,
  naics TEXT,
  psc TEXT,
  set_aside TEXT,
  value_min REAL,
  value_max REAL,
  sources TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT REFERENCES opportunities(id) ON DELETE CASCADE,
  project_id TEXT,
  kind TEXT NOT NULL DEFAULT 'solicitation',
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  byte_size INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT,
  page_count INTEGER,
  parse_status TEXT NOT NULL DEFAULT 'pending',
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS documents_org_opp ON documents(org_id, opportunity_id);

CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_from INTEGER NOT NULL DEFAULT 1,
  page_to INTEGER NOT NULL DEFAULT 1,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  token_count INTEGER
);

CREATE TABLE IF NOT EXISTS opportunity_requirements (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT,
  is_knockout INTEGER NOT NULL DEFAULT 0,
  citation_chunk_id TEXT,
  citation_text TEXT,
  confidence REAL,
  source TEXT NOT NULL DEFAULT 'user'
);

CREATE TABLE IF NOT EXISTS opportunity_events (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  occurred_at TEXT NOT NULL,
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  input_ref TEXT,
  output_ref TEXT,
  error TEXT,
  model TEXT,
  prompt_version TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  owner_client TEXT,
  client_contact TEXT,
  location_city TEXT,
  location_state TEXT,
  completion_year INTEGER,
  construction_cost REAL,
  firm_fee REAL,
  firm_role TEXT,
  typology TEXT,
  owner_type TEXT,
  square_footage REAL,
  disciplines TEXT,
  scope_summary TEXT,
  relevance_tags TEXT,
  sf330_profile_code TEXT,
  completeness_score REAL NOT NULL DEFAULT 0,
  review_status TEXT NOT NULL DEFAULT 'verified',
  import_source TEXT,
  is_synthetic INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT,
  duplicated_from_id TEXT,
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
  certifications TEXT,
  disciplines TEXT,
  resume_summary TEXT,
  education TEXT,
  employment_history TEXT,
  availability TEXT,
  review_status TEXT NOT NULL DEFAULT 'verified',
  import_source TEXT,
  resume_import_status TEXT,
  is_synthetic INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_employees (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role_on_project TEXT,
  UNIQUE(project_id, employee_id)
);

CREATE TABLE IF NOT EXISTS go_no_go_decisions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  scorecard TEXT NOT NULL,
  rationale TEXT,
  decided_by TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS match_runs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'succeeded',
  model_info TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_matches (
  id TEXT PRIMARY KEY,
  match_run_id TEXT NOT NULL REFERENCES match_runs(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  score REAL NOT NULL,
  explanation TEXT NOT NULL,
  criteria_hits TEXT
);

CREATE TABLE IF NOT EXISTS employee_matches (
  id TEXT PRIMARY KEY,
  match_run_id TEXT NOT NULL REFERENCES match_runs(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  score REAL NOT NULL,
  explanation TEXT NOT NULL,
  criteria_hits TEXT
);

CREATE TABLE IF NOT EXISTS import_review_items (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'needs_review',
  payload TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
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
  approved_by TEXT,
  approved_at TEXT,
  submitted_at TEXT,
  checklist TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS application_versions (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  payload TEXT NOT NULL,
  export_storage_key TEXT,
  created_by TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS application_sections (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'user',
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS application_sections_app_key
  ON application_sections(application_id, section_key);

CREATE TABLE IF NOT EXISTS application_projects (
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  narrative_override TEXT,
  UNIQUE(application_id, project_id)
);

CREATE TABLE IF NOT EXISTS application_employees (
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  role_override TEXT,
  UNIQUE(application_id, employee_id)
);

CREATE TABLE IF NOT EXISTS application_checks (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  check_key TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  issue_kind TEXT NOT NULL DEFAULT 'deterministic',
  message TEXT NOT NULL,
  requirement_id TEXT,
  section_key TEXT,
  citation TEXT
);

CREATE TABLE IF NOT EXISTS application_partners (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  partner_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'subconsultant',
  disciplines TEXT,
  contact_name TEXT,
  notes TEXT,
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
  plan_key TEXT DEFAULT 'starter',
  seat_quantity INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'trialing',
  current_period_end TEXT
);

CREATE TABLE IF NOT EXISTS pipeline_stages (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS pipeline_stages_org_key
  ON pipeline_stages(org_id, stage_key);

CREATE TABLE IF NOT EXISTS opportunity_tasks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  assignee_member_id TEXT,
  due_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS opportunity_comments (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  author_user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  href TEXT,
  opportunity_id TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS notifications_user_read
  ON notifications(user_id, read_at);

CREATE TABLE IF NOT EXISTS assistant_threads (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  opportunity_id TEXT REFERENCES opportunities(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL,
  title TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assistant_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES assistant_threads(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  citations TEXT,
  model TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS onboarding_progress (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  step_org INTEGER NOT NULL DEFAULT 0,
  step_firm INTEGER NOT NULL DEFAULT 0,
  step_search_profile INTEGER NOT NULL DEFAULT 0,
  step_import INTEGER NOT NULL DEFAULT 0,
  step_gaps INTEGER NOT NULL DEFAULT 0,
  step_opportunities INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id TEXT PRIMARY KEY,
  org_id TEXT REFERENCES orgs(id) ON DELETE CASCADE,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  provider TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sent_at TEXT
);
`

function addColumnIfMissing(
  database: InstanceType<typeof Database>,
  table: string,
  column: string,
  ddl: string,
) {
  const cols = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  if (!cols.some((c) => c.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
  }
}

export function runSqliteMigrate(dbPath = resolveSqlitePath()) {
  const db = new Database(dbPath);
  db.exec(sql);

  // Upgrade Phase 1 opportunity rows for Phase 2 columns
  // SQLite ALTER ADD COLUMN cannot use non-constant defaults — keep DDL simple.
  const oppUpgrades: Array<[string, string]> = [
    ["psc", "psc TEXT"],
    ["notice_type", "notice_type TEXT"],
    ["solicitation_number", "solicitation_number TEXT"],
    ["source_url", "source_url TEXT"],
    ["is_synthetic", "is_synthetic INTEGER DEFAULT 0"],
    ["amendment_of_external_id", "amendment_of_external_id TEXT"],
    ["dismissed_at", "dismissed_at TEXT"],
    ["saved_at", "saved_at TEXT"],
    ["updated_at", "updated_at TEXT"],
  ];
  for (const [name, ddl] of oppUpgrades) {
    addColumnIfMissing(db, "opportunities", name, ddl);
  }
  db.exec(`UPDATE opportunities SET is_synthetic = 0 WHERE is_synthetic IS NULL`);
  db.exec(
    `UPDATE opportunities SET updated_at = COALESCE(updated_at, created_at, datetime('now')) WHERE updated_at IS NULL`,
  );

  const orgUpgrades: Array<[string, string]> = [
    ["sam_registration_status", "sam_registration_status TEXT"],
    ["sam_expiration", "sam_expiration TEXT"],
    ["insurance", "insurance TEXT"],
    ["authorized_reps", "authorized_reps TEXT"],
    ["duns_legacy", "duns_legacy TEXT"],
    ["legal_entity_type", "legal_entity_type TEXT"],
    ["year_established", "year_established INTEGER"],
    ["employee_count_band", "employee_count_band TEXT"],
  ];
  for (const [name, ddl] of orgUpgrades) {
    addColumnIfMissing(db, "orgs", name, ddl);
  }

  const projectUpgrades: Array<[string, string]> = [
    ["client_contact", "client_contact TEXT"],
    ["owner_type", "owner_type TEXT"],
    ["square_footage", "square_footage REAL"],
    ["review_status", "review_status TEXT DEFAULT 'verified'"],
    ["import_source", "import_source TEXT"],
    ["is_synthetic", "is_synthetic INTEGER DEFAULT 0"],
    ["cover_image_url", "cover_image_url TEXT"],
    ["archived_at", "archived_at TEXT"],
    ["duplicated_from_id", "duplicated_from_id TEXT"],
  ];
  for (const [name, ddl] of projectUpgrades) {
    addColumnIfMissing(db, "projects", name, ddl);
  }

  const employeeUpgrades: Array<[string, string]> = [
    ["certifications", "certifications TEXT"],
    ["availability", "availability TEXT"],
    ["review_status", "review_status TEXT DEFAULT 'verified'"],
    ["import_source", "import_source TEXT"],
    ["resume_import_status", "resume_import_status TEXT"],
    ["photo_url", "photo_url TEXT"],
    ["is_synthetic", "is_synthetic INTEGER DEFAULT 0"],
    ["archived_at", "archived_at TEXT"],
    ["created_at", "created_at TEXT"],
    ["updated_at", "updated_at TEXT"],
  ];
  for (const [name, ddl] of employeeUpgrades) {
    addColumnIfMissing(db, "employees", name, ddl);
  }

  const applicationUpgrades: Array<[string, string]> = [
    ["approved_by", "approved_by TEXT"],
    ["approved_at", "approved_at TEXT"],
    ["checklist", "checklist TEXT"],
    ["updated_at", "updated_at TEXT"],
  ];
  for (const [name, ddl] of applicationUpgrades) {
    addColumnIfMissing(db, "applications", name, ddl);
  }
  db.exec(
    `UPDATE applications SET updated_at = COALESCE(updated_at, created_at, datetime('now')) WHERE updated_at IS NULL`,
  );

  addColumnIfMissing(db, "subscriptions", "plan_key", "plan_key TEXT");
  db.exec(
    `UPDATE subscriptions SET plan_key = COALESCE(plan_key, 'starter') WHERE plan_key IS NULL`,
  );

  db.close();
  console.log(`Migrated SQLite database at ${dbPath}`);
  return dbPath;
}

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] &&
  /migrate\.(ts|js|mjs|cjs)$/.test(process.argv[1].replace(/\\/g, "/"));
if (isMain) {
  runSqliteMigrate();
}
