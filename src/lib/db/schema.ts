import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

/** Phase 1 identity & tenancy — SQLite-compatible mirror of DATABASE_SCHEMA.md */

export const orgs = sqliteTable("orgs", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  brandDisplayName: text("brand_display_name"),
  uei: text("uei"),
  cageCode: text("cage_code"),
  primaryNaics: text("primary_naics"), // JSON array string
  certifications: text("certifications"), // JSON
  disciplines: text("disciplines"), // JSON array string
  stripeCustomerId: text("stripe_customer_id"),
  planStatus: text("plan_status").notNull().default("trialing"),
  onboardingCompletedAt: text("onboarding_completed_at"),
  isDemo: integer("is_demo", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const orgOffices = sqliteTable("org_offices", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  city: text("city"),
  state: text("state"),
  country: text("country").default("US"),
  isHq: integer("is_hq", { mode: "boolean" }).notNull().default(false),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  avatarUrl: text("avatar_url"),
  passwordHash: text("password_hash"), // Local Dev Auth only
  authProvider: text("auth_provider").notNull().default("local"), // local | supabase
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const orgMembers = sqliteTable(
  "org_members",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("contributor"),
    officeId: text("office_id"),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    uniqueIndex("org_members_org_user").on(t.orgId, t.userId),
    index("org_members_user").on(t.userId),
  ],
);

export const orgInvites = sqliteTable("org_invites", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").notNull().default("contributor"),
  tokenHash: text("token_hash").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const opportunitySources = sqliteTable("opportunity_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  baseUrl: text("base_url"),
});

export const opportunities = sqliteTable(
  "opportunities",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    sourceId: text("source_id")
      .notNull()
      .references(() => opportunitySources.id),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    agency: text("agency"),
    location: text("location"),
    postedAt: text("posted_at"),
    dueAt: text("due_at"),
    naics: text("naics"), // JSON array
    psc: text("psc"), // JSON array
    setAside: text("set_aside"),
    estimatedValue: real("estimated_value"),
    rawMetadata: text("raw_metadata"),
    summary: text("summary"),
    stage: text("stage").notNull().default("new"),
    ownerMemberId: text("owner_member_id"),
    fitScore: real("fit_score"),
    noticeType: text("notice_type"),
    solicitationNumber: text("solicitation_number"),
    sourceUrl: text("source_url"),
    /** Labeled synthetic/demo rows — never from live SAM ingest */
    isSynthetic: integer("is_synthetic", { mode: "boolean" })
      .notNull()
      .default(false),
    amendmentOfExternalId: text("amendment_of_external_id"),
    dismissedAt: text("dismissed_at"),
    savedAt: text("saved_at"),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    uniqueIndex("opportunities_org_source_ext").on(
      t.orgId,
      t.sourceId,
      t.externalId,
    ),
    index("opportunities_org_stage_due").on(t.orgId, t.stage, t.dueAt),
  ],
);

export const searchProfiles = sqliteTable("search_profiles", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  disciplines: text("disciplines"), // JSON array
  keywords: text("keywords"),
  states: text("states"), // JSON array
  naics: text("naics"), // JSON array
  psc: text("psc"), // JSON array
  setAside: text("set_aside"),
  valueMin: real("value_min"),
  valueMax: real("value_max"),
  sources: text("sources"), // JSON array of source ids
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdBy: text("created_by"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const documents = sqliteTable(
  "documents",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    opportunityId: text("opportunity_id").references(() => opportunities.id, {
      onDelete: "cascade",
    }),
    projectId: text("project_id"),
    kind: text("kind").notNull().default("solicitation"),
    filename: text("filename").notNull(),
    contentType: text("content_type").notNull(),
    storageKey: text("storage_key").notNull(),
    byteSize: integer("byte_size").notNull().default(0),
    sha256: text("sha256"),
    pageCount: integer("page_count"),
    parseStatus: text("parse_status").notNull().default("pending"),
    createdBy: text("created_by"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index("documents_org_opp").on(t.orgId, t.opportunityId)],
);

export const documentChunks = sqliteTable("document_chunks", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  pageFrom: integer("page_from").notNull().default(1),
  pageTo: integer("page_to").notNull().default(1),
  chunkIndex: integer("chunk_index").notNull().default(0),
  text: text("text").notNull(),
  tokenCount: integer("token_count"),
});

export const opportunityRequirements = sqliteTable("opportunity_requirements", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  label: text("label").notNull(),
  detail: text("detail"),
  isKnockout: integer("is_knockout", { mode: "boolean" }).notNull().default(false),
  citationChunkId: text("citation_chunk_id"),
  citationText: text("citation_text"),
  confidence: real("confidence"),
  source: text("source").notNull().default("user"), // user | ai | heuristic
});

export const opportunityEvents = sqliteTable("opportunity_events", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  occurredAt: text("occurred_at").notNull(),
  sourceUrl: text("source_url"),
});

export const jobs = sqliteTable("jobs", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // ingest_parse | extract_requirements | sam_sync
  status: text("status").notNull().default("queued"), // queued | running | succeeded | failed
  inputRef: text("input_ref"),
  outputRef: text("output_ref"),
  error: text("error"),
  model: text("model"),
  promptVersion: text("prompt_version"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  startedAt: text("started_at"),
  finishedAt: text("finished_at"),
});

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ownerClient: text("owner_client"),
    locationCity: text("location_city"),
    locationState: text("location_state"),
    completionYear: integer("completion_year"),
    constructionCost: real("construction_cost"),
    firmFee: real("firm_fee"),
    firmRole: text("firm_role"),
    typology: text("typology"),
    disciplines: text("disciplines"),
    scopeSummary: text("scope_summary"),
    relevanceTags: text("relevance_tags"),
    sf330ProfileCode: text("sf330_profile_code"),
    completenessScore: real("completeness_score").notNull().default(0),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [index("projects_org_completeness").on(t.orgId, t.completenessScore)],
);

export const employees = sqliteTable("employees", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  userId: text("user_id"),
  fullName: text("full_name").notNull(),
  title: text("title"),
  officeId: text("office_id"),
  yearsExperience: real("years_experience"),
  yearsWithFirm: real("years_with_firm"),
  licenses: text("licenses"),
  disciplines: text("disciplines"),
  resumeSummary: text("resume_summary"),
  education: text("education"),
  employmentHistory: text("employment_history"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id").references(() => opportunities.id),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  formType: text("form_type").notNull().default("sf330"),
  dueAt: text("due_at"),
  createdBy: text("created_by").notNull(),
  submittedAt: text("submitted_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
  actorUserId: text("actor_user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  meta: text("meta"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const subscriptions = sqliteTable("subscriptions", {
  orgId: text("org_id")
    .primaryKey()
    .references(() => orgs.id, { onDelete: "cascade" }),
  stripeSubscriptionId: text("stripe_subscription_id"),
  priceId: text("price_id"),
  seatQuantity: integer("seat_quantity").notNull().default(5),
  status: text("status").notNull().default("trialing"),
  currentPeriodEnd: text("current_period_end"),
});
