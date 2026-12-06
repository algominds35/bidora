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
  samRegistrationStatus: text("sam_registration_status"), // active | inactive | unknown
  samExpiration: text("sam_expiration"),
  primaryNaics: text("primary_naics"), // JSON array string
  certifications: text("certifications"), // JSON {dbe,wbe,...}
  disciplines: text("disciplines"), // JSON array string
  insurance: text("insurance"), // JSON policies
  authorizedReps: text("authorized_reps"), // JSON people allowed to sign
  dunsLegacy: text("duns_legacy"),
  legalEntityType: text("legal_entity_type"),
  yearEstablished: integer("year_established"),
  employeeCountBand: text("employee_count_band"),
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
    clientContact: text("client_contact"),
    locationCity: text("location_city"),
    locationState: text("location_state"),
    completionYear: integer("completion_year"),
    constructionCost: real("construction_cost"),
    firmFee: real("firm_fee"),
    firmRole: text("firm_role"),
    typology: text("typology"),
    ownerType: text("owner_type"), // federal | state | local | private
    squareFootage: real("square_footage"),
    disciplines: text("disciplines"),
    scopeSummary: text("scope_summary"),
    relevanceTags: text("relevance_tags"),
    sf330ProfileCode: text("sf330_profile_code"),
    completenessScore: real("completeness_score").notNull().default(0),
    reviewStatus: text("review_status").notNull().default("verified"), // verified | needs_review | imported
    importSource: text("import_source"), // manual | csv | pdf | demo
    isSynthetic: integer("is_synthetic", { mode: "boolean" })
      .notNull()
      .default(false),
    coverImageUrl: text("cover_image_url"),
    archivedAt: text("archived_at"),
    duplicatedFromId: text("duplicated_from_id"),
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
  licenses: text("licenses"), // JSON [{state,type,number,expiresAt}]
  certifications: text("certifications"), // JSON [{name,issuer,expiresAt}]
  disciplines: text("disciplines"),
  resumeSummary: text("resume_summary"),
  education: text("education"),
  employmentHistory: text("employment_history"),
  availability: text("availability"), // available | limited | unavailable
  reviewStatus: text("review_status").notNull().default("verified"),
  importSource: text("import_source"),
  resumeImportStatus: text("resume_import_status"), // none | queued | needs_review | ready
  photoUrl: text("photo_url"),
  isSynthetic: integer("is_synthetic", { mode: "boolean" })
    .notNull()
    .default(false),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  archivedAt: text("archived_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const projectEmployees = sqliteTable(
  "project_employees",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    roleOnProject: text("role_on_project"),
  },
  (t) => [uniqueIndex("project_employees_pk").on(t.projectId, t.employeeId)],
);

export const goNoGoDecisions = sqliteTable("go_no_go_decisions", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  decision: text("decision").notNull(), // go | no_go | defer | draft
  scorecard: text("scorecard").notNull(), // JSON criteria results
  rationale: text("rationale"),
  decidedBy: text("decided_by"),
  decidedAt: text("decided_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const matchRuns = sqliteTable("match_runs", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("succeeded"),
  modelInfo: text("model_info"), // JSON — keyword/structured vs semantic
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const projectMatches = sqliteTable("project_matches", {
  id: text("id").primaryKey(),
  matchRunId: text("match_run_id")
    .notNull()
    .references(() => matchRuns.id, { onDelete: "cascade" }),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  score: real("score").notNull(),
  explanation: text("explanation").notNull(),
  criteriaHits: text("criteria_hits"), // JSON
});

export const employeeMatches = sqliteTable("employee_matches", {
  id: text("id").primaryKey(),
  matchRunId: text("match_run_id")
    .notNull()
    .references(() => matchRuns.id, { onDelete: "cascade" }),
  employeeId: text("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  score: real("score").notNull(),
  explanation: text("explanation").notNull(),
  criteriaHits: text("criteria_hits"),
});

export const importReviewItems = sqliteTable("import_review_items", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  entityType: text("entity_type").notNull(), // project | employee | requirement
  entityId: text("entity_id"),
  source: text("source").notNull(), // csv | pdf | heuristic | ai
  status: text("status").notNull().default("needs_review"),
  payload: text("payload"),
  notes: text("notes"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id").references(() => opportunities.id),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"), // draft | in_review | approved | final | submitted
  formType: text("form_type").notNull().default("sf330"),
  dueAt: text("due_at"),
  createdBy: text("created_by").notNull(),
  approvedBy: text("approved_by"),
  approvedAt: text("approved_at"),
  submittedAt: text("submitted_at"),
  checklist: text("checklist"), // JSON checklist items
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const applicationVersions = sqliteTable("application_versions", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  payload: text("payload").notNull(), // JSON structured SF 330
  exportStorageKey: text("export_storage_key"),
  createdBy: text("created_by").notNull(),
  note: text("note"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const applicationSections = sqliteTable("application_sections", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  sectionKey: text("section_key").notNull(), // sf330_a … sf330_h, part2, cover
  title: text("title").notNull(),
  content: text("content").notNull(), // JSON or text
  source: text("source").notNull().default("user"), // user | verified_profile | library | system
  verificationStatus: text("verification_status").notNull().default("unverified"), // verified | unverified | missing
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const applicationProjects = sqliteTable(
  "application_projects",
  {
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    narrativeOverride: text("narrative_override"),
  },
  (t) => [
    uniqueIndex("application_projects_pk").on(t.applicationId, t.projectId),
  ],
);

export const applicationEmployees = sqliteTable(
  "application_employees",
  {
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    roleOverride: text("role_override"),
  },
  (t) => [
    uniqueIndex("application_employees_pk").on(t.applicationId, t.employeeId),
  ],
);

export const applicationChecks = sqliteTable("application_checks", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  checkKey: text("check_key").notNull(),
  severity: text("severity").notNull(), // info | warn | block
  status: text("status").notNull(), // pass | fail | unknown | judgment
  issueKind: text("issue_kind").notNull().default("deterministic"), // deterministic | judgment
  message: text("message").notNull(),
  requirementId: text("requirement_id"),
  sectionKey: text("section_key"),
  citation: text("citation"), // JSON
});

export const applicationPartners = sqliteTable("application_partners", {
  id: text("id").primaryKey(),
  applicationId: text("application_id")
    .notNull()
    .references(() => applications.id, { onDelete: "cascade" }),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  partnerName: text("partner_name").notNull(),
  role: text("role").notNull().default("subconsultant"), // subconsultant | JV | prime_partner
  disciplines: text("disciplines"),
  contactName: text("contact_name"),
  notes: text("notes"),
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
  planKey: text("plan_key").default("starter"), // starter | pro | enterprise
  seatQuantity: integer("seat_quantity").notNull().default(5),
  status: text("status").notNull().default("trialing"),
  currentPeriodEnd: text("current_period_end"),
});

/** Customizable pipeline stage labels/order per org (keys stay stable). */
export const pipelineStages = sqliteTable(
  "pipeline_stages",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    stageKey: text("stage_key").notNull(),
    label: text("label").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  },
  (t) => [uniqueIndex("pipeline_stages_org_key").on(t.orgId, t.stageKey)],
);

export const opportunityTasks = sqliteTable("opportunity_tasks", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status").notNull().default("open"), // open | done | cancelled
  assigneeMemberId: text("assignee_member_id"),
  dueAt: text("due_at"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  completedAt: text("completed_at"),
});

export const opportunityComments = sqliteTable("opportunity_comments", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  authorUserId: text("author_user_id").notNull(),
  body: text("body").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const notifications = sqliteTable("notifications", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  kind: text("kind").notNull(), // amendment | assignment | task | invite | system | assistant
  title: text("title").notNull(),
  body: text("body"),
  href: text("href"),
  opportunityId: text("opportunity_id"),
  readAt: text("read_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const assistantThreads = sqliteTable("assistant_threads", {
  id: text("id").primaryKey(),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  opportunityId: text("opportunity_id").references(() => opportunities.id, {
    onDelete: "cascade",
  }),
  createdBy: text("created_by").notNull(),
  title: text("title"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const assistantMessages = sqliteTable("assistant_messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id")
    .notNull()
    .references(() => assistantThreads.id, { onDelete: "cascade" }),
  orgId: text("org_id")
    .notNull()
    .references(() => orgs.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // user | assistant | system
  content: text("content").notNull(),
  citations: text("citations"), // JSON spans — never auto-modifies verified library
  model: text("model"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const onboardingProgress = sqliteTable("onboarding_progress", {
  orgId: text("org_id")
    .primaryKey()
    .references(() => orgs.id, { onDelete: "cascade" }),
  stepOrg: integer("step_org", { mode: "boolean" }).notNull().default(false),
  stepFirm: integer("step_firm", { mode: "boolean" }).notNull().default(false),
  stepSearchProfile: integer("step_search_profile", { mode: "boolean" })
    .notNull()
    .default(false),
  stepImport: integer("step_import", { mode: "boolean" }).notNull().default(false),
  stepGaps: integer("step_gaps", { mode: "boolean" }).notNull().default(false),
  stepOpportunities: integer("step_opportunities", { mode: "boolean" })
    .notNull()
    .default(false),
  completedAt: text("completed_at"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const emailOutbox = sqliteTable("email_outbox", {
  id: text("id").primaryKey(),
  orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("queued"), // queued | sent | blocked | failed
  provider: text("provider"), // resend | smtp | none
  error: text("error"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  sentAt: text("sent_at"),
});
