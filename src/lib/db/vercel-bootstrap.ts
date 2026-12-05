import type Database from "better-sqlite3";
import { hashSync } from "bcryptjs";
import { DEMO_ORG_SLUG, OPPORTUNITY_STAGES, STAGE_LABELS } from "@/lib/constants";
import type { SessionPayload } from "@/lib/auth/session";

/** Stable IDs so every Vercel /tmp instance seeds the same demo row keys. */
export const DEMO_IDS = {
  orgId: "demo_org_northridge",
  userId: "demo_user_alex",
  memberId: "demo_member_owner",
  officeId: "demo_office_hq",
  oppId: "demo_opp_sam_001",
  oppId2: "demo_opp_sam_002",
  projectIds: [
    "demo_proj_va_clinic",
    "demo_proj_stem",
    "demo_proj_civic",
  ] as const,
  employeeIds: [
    "demo_emp_jordan",
    "demo_emp_sam",
    "demo_emp_casey",
  ] as const,
} as const;

/**
 * Northridge demo seed for serverless cold starts (/tmp SQLite).
 * Deterministic IDs keep sessions valid across instances; library rows
 * make Projects / People / matching usable without a full local seed.
 */
export function ensureMinimalDemoSeed(
  sqlite: InstanceType<typeof Database>,
): void {
  const insertSource = sqlite.prepare(
    `INSERT OR IGNORE INTO opportunity_sources (id, name, base_url) VALUES (?, ?, ?)`,
  );
  insertSource.run("sam_gov", "SAM.gov", "https://sam.gov");
  insertSource.run("manual", "Manual / Invited", null);

  const byStableId = sqlite
    .prepare("SELECT id FROM users WHERE id = ? LIMIT 1")
    .get(DEMO_IDS.userId) as { id: string } | undefined;
  if (byStableId) {
    ensureDemoOrgGraph(
      sqlite,
      DEMO_IDS.orgId,
      DEMO_IDS.userId,
      DEMO_IDS.memberId,
    );
    return;
  }

  // Legacy cold-start may have seeded demo@ with nanoid IDs — keep that graph,
  // do not try to insert a second demo@ (email UNIQUE).
  const byEmail = sqlite
    .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
    .get("demo@bidora.local") as { id: string } | undefined;
  if (byEmail) {
    const member = sqlite
      .prepare(
        `SELECT id, org_id FROM org_members WHERE user_id = ? AND status = 'active' LIMIT 1`,
      )
      .get(byEmail.id) as { id: string; org_id: string } | undefined;
    if (member) {
      ensureDemoStages(sqlite, member.org_id);
      const office = sqlite
        .prepare(
          `SELECT id FROM org_offices WHERE org_id = ? ORDER BY is_hq DESC LIMIT 1`,
        )
        .get(member.org_id) as { id: string } | undefined;
      ensureDemoLibrary(
        sqlite,
        member.org_id,
        office?.id || DEMO_IDS.officeId,
        member.id,
      );
      return;
    }
  }

  seedStableDemo(sqlite);
}

function seedStableDemo(sqlite: InstanceType<typeof Database>) {
  const now = new Date().toISOString();
  const { orgId, userId, memberId, officeId, oppId } = DEMO_IDS;

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO orgs (
        id, name, slug, brand_display_name, uei, cage_code, primary_naics,
        certifications, disciplines, plan_status, onboarding_completed_at,
        is_demo, created_at, updated_at, sam_registration_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'trialing', ?, 1, ?, ?, 'active')`,
    )
    .run(
      orgId,
      "Northridge Collaborative",
      DEMO_ORG_SLUG,
      "Northridge Collaborative",
      "DEMO123UEI456",
      "1DEMO",
      JSON.stringify(["541310", "541330"]),
      JSON.stringify({ small_business: true }),
      JSON.stringify(["architecture", "civil", "structural", "mep"]),
      now,
      now,
      now,
    );

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO org_offices (id, org_id, name, city, state, country, is_hq)
       VALUES (?, ?, ?, ?, ?, 'US', 1)`,
    )
    .run(officeId, orgId, "Denver HQ", "Denver", "CO");

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, full_name, password_hash, auth_provider, created_at)
       VALUES (?, ?, ?, ?, 'local', ?)`,
    )
    .run(
      userId,
      "demo@bidora.local",
      "Alex Rivera",
      hashSync("demo-password-123", 10),
      now,
    );

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role, office_id, status, created_at)
       VALUES (?, ?, ?, 'owner', ?, 'active', ?)`,
    )
    .run(memberId, orgId, userId, officeId, now);

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO subscriptions (org_id, status, seat_quantity, plan_key, current_period_end)
       VALUES (?, 'trialing', 25, 'pro', ?)`,
    )
    .run(orgId, new Date(Date.now() + 14 * 86400000).toISOString());

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO opportunities (
        id, org_id, source_id, external_id, title, agency, location, due_at,
        naics, psc, summary, stage, owner_member_id, fit_score, notice_type,
        solicitation_number, is_synthetic, saved_at, created_at, updated_at
      ) VALUES (?, ?, 'sam_gov', 'DEMO-SAM-001', ?, ?, ?, ?, ?, ?, ?, 'triage', ?, 86,
        'Solicitation', 'DEMO-SAM-001', 1, ?, ?, ?)`,
    )
    .run(
      oppId,
      orgId,
      "A/E Services — Regional Medical Center Modernization",
      "Dept. of Veterans Affairs",
      "Denver, CO",
      new Date(Date.now() + 21 * 86400000).toISOString(),
      JSON.stringify(["541310"]),
      JSON.stringify(["C211"]),
      "[SYNTHETIC DEMO — not live SAM.gov] Indefinite-delivery A/E services for medical facility modernization. SF 330 Part I required.",
      memberId,
      now,
      now,
      now,
    );

  ensureDemoStages(sqlite, orgId);
  ensureDemoLibrary(sqlite, orgId, officeId, memberId);
  console.log(
    "[bidora] Bootstrapped stable demo workspace in SQLite (serverless)",
  );
}

/**
 * Past projects + people for YOUR demo firm (Northridge).
 * Bidora is not a directory of other companies — the library is the firm’s own
 * project/people records used for matching, eligibility, and SF 330 fill.
 */
function ensureDemoLibrary(
  sqlite: InstanceType<typeof Database>,
  orgId: string,
  officeId: string,
  memberId: string,
) {
  const now = new Date().toISOString();
  const projectRows: Array<{
    id: string;
    name: string;
    ownerClient: string;
    city: string;
    state: string;
    year: number;
    cost: number;
    fee: number;
    typology: string;
    disciplines: string[];
    summary: string;
    score: number;
  }> = [
    {
      id: DEMO_IDS.projectIds[0],
      name: "Mountain View VA Outpatient Clinic Expansion",
      ownerClient: "Dept. of Veterans Affairs",
      city: "Aurora",
      state: "CO",
      year: 2023,
      cost: 48_000_000,
      fee: 3_200_000,
      typology: "healthcare",
      disciplines: ["architecture", "mep"],
      summary:
        "40,000 SF outpatient clinic expansion including exam suites and pharmacy.",
      score: 82,
    },
    {
      id: DEMO_IDS.projectIds[1],
      name: "Front Range Community College STEM Building",
      ownerClient: "Colorado Community College System",
      city: "Westminster",
      state: "CO",
      year: 2022,
      cost: 62_000_000,
      fee: 4_100_000,
      typology: "education",
      disciplines: ["architecture", "structural", "civil"],
      summary:
        "New STEM academic building with labs, collaborative learning, and plaza.",
      score: 74,
    },
    {
      id: DEMO_IDS.projectIds[2],
      name: "City of Boulder Civic Campus Renovation",
      ownerClient: "City of Boulder",
      city: "Boulder",
      state: "CO",
      year: 2021,
      cost: 28_500_000,
      fee: 1_850_000,
      typology: "civic",
      disciplines: ["architecture", "civil"],
      summary: "Phased renovation of civic campus with accessibility upgrades.",
      score: 68,
    },
  ];

  const insertProject = sqlite.prepare(
    `INSERT OR IGNORE INTO projects (
      id, org_id, name, owner_client, location_city, location_state, completion_year,
      construction_cost, firm_fee, firm_role, typology, disciplines, scope_summary,
      relevance_tags, completeness_score, review_status, import_source, is_synthetic, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'prime', ?, ?, ?, ?, ?, 'verified', 'demo', 1, ?, ?)`,
  );
  for (const p of projectRows) {
    insertProject.run(
      p.id,
      orgId,
      p.name,
      p.ownerClient,
      p.city,
      p.state,
      p.year,
      p.cost,
      p.fee,
      p.typology,
      JSON.stringify(p.disciplines),
      p.summary,
      JSON.stringify([p.typology, "federal-adjacent"]),
      p.score,
      now,
      now,
    );
  }

  const people: Array<{
    id: string;
    fullName: string;
    title: string;
    years: number;
    withFirm: number;
    disciplines: string[];
  }> = [
    {
      id: DEMO_IDS.employeeIds[0],
      fullName: "Jordan Blake",
      title: "Principal Architect",
      years: 22,
      withFirm: 11,
      disciplines: ["architecture"],
    },
    {
      id: DEMO_IDS.employeeIds[1],
      fullName: "Sam Okonkwo",
      title: "Structural Engineering Lead",
      years: 18,
      withFirm: 7,
      disciplines: ["structural"],
    },
    {
      id: DEMO_IDS.employeeIds[2],
      fullName: "Casey Nguyen",
      title: "Proposal Manager",
      years: 12,
      withFirm: 5,
      disciplines: ["architecture"],
    },
  ];

  const insertPerson = sqlite.prepare(
    `INSERT OR IGNORE INTO employees (
      id, org_id, full_name, title, office_id, years_experience, years_with_firm,
      disciplines, licenses, resume_summary, review_status, import_source,
      is_synthetic, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'demo', 1, 1)`,
  );
  for (const person of people) {
    insertPerson.run(
      person.id,
      orgId,
      person.fullName,
      person.title,
      officeId,
      person.years,
      person.withFirm,
      JSON.stringify(person.disciplines),
      JSON.stringify([{ state: "CO", type: "PE/RA" }]),
      `${person.title} with ${person.years} years of experience.`,
    );
  }

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO opportunities (
        id, org_id, source_id, external_id, title, agency, location, due_at,
        naics, psc, summary, stage, owner_member_id, fit_score, notice_type,
        solicitation_number, is_synthetic, saved_at, created_at, updated_at
      ) VALUES (?, ?, 'sam_gov', 'DEMO-SAM-002', ?, ?, ?, ?, ?, ?, ?, 'new', ?, 71,
        'Sources Sought', 'DEMO-SAM-002', 1, ?, ?, ?)`,
    )
    .run(
      DEMO_IDS.oppId2,
      orgId,
      "Indefinite Delivery A/E — Multi-State Transportation Corridor",
      "Federal Highway Administration",
      "Denver, CO / Multi-state",
      new Date(Date.now() + 35 * 86400000).toISOString(),
      JSON.stringify(["541330"]),
      JSON.stringify(["C211"]),
      "[SYNTHETIC DEMO — not live SAM.gov] Sources sought for multi-discipline A/E on corridor improvements.",
      memberId,
      now,
      now,
      now,
    );
}

function ensureDemoStages(
  sqlite: InstanceType<typeof Database>,
  orgId: string,
) {
  OPPORTUNITY_STAGES.forEach((key, i) => {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO pipeline_stages (id, org_id, stage_key, label, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
      )
      .run(`demo_stage_${key}`, orgId, key, STAGE_LABELS[key], i);
  });
}

function ensureDemoOrgGraph(
  sqlite: InstanceType<typeof Database>,
  orgId: string,
  userId: string,
  memberId: string,
) {
  const org = sqlite
    .prepare("SELECT id FROM orgs WHERE id = ?")
    .get(orgId) as { id: string } | undefined;
  if (!org) {
    seedStableDemo(sqlite);
    return;
  }
  ensureDemoStages(sqlite, orgId);
  const member = sqlite
    .prepare("SELECT id FROM org_members WHERE id = ?")
    .get(memberId);
  if (!member) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role, office_id, status, created_at)
         VALUES (?, ?, ?, 'owner', ?, 'active', ?)`,
      )
      .run(
        memberId,
        orgId,
        userId,
        DEMO_IDS.officeId,
        new Date().toISOString(),
      );
  }
  ensureDemoLibrary(sqlite, orgId, DEMO_IDS.officeId, memberId);
}

/**
 * When a request lands on a different Vercel instance, the JWT org may be
 * missing from that instance's /tmp DB. Recreate a compatible demo graph so
 * FK inserts (pipeline stages, etc.) do not 500.
 */
export function reconcileSessionOrg(
  sqlite: InstanceType<typeof Database>,
  session: SessionPayload,
): void {
  if (!session.orgId) return;
  const org = sqlite
    .prepare("SELECT id FROM orgs WHERE id = ?")
    .get(session.orgId) as { id: string } | undefined;
  if (org) {
    ensureDemoStages(sqlite, session.orgId);
    if (
      session.isDemo ||
      session.email === "demo@bidora.local" ||
      session.orgId === DEMO_IDS.orgId
    ) {
      ensureDemoLibrary(
        sqlite,
        session.orgId,
        DEMO_IDS.officeId,
        session.memberId || DEMO_IDS.memberId,
      );
    }
    return;
  }

  if (
    session.isDemo ||
    session.email === "demo@bidora.local" ||
    session.userId === DEMO_IDS.userId
  ) {
    seedStableDemo(sqlite);
    return;
  }

  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT OR IGNORE INTO orgs (
        id, name, slug, brand_display_name, plan_status, is_demo,
        onboarding_completed_at, created_at, updated_at, disciplines, certifications, primary_naics
      ) VALUES (?, ?, ?, ?, 'trialing', ?, ?, ?, ?, '[]', '{}', '[]')`,
    )
    .run(
      session.orgId,
      session.orgName || "Workspace",
      session.orgSlug || `org-${session.orgId.slice(0, 8)}`,
      session.orgName || "Workspace",
      session.isDemo ? 1 : 0,
      now,
      now,
      now,
    );

  sqlite
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, full_name, auth_provider, created_at)
       VALUES (?, ?, ?, 'local', ?)`,
    )
    .run(session.userId, session.email, session.fullName, now);

  if (session.memberId) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role, status, created_at)
         VALUES (?, ?, ?, ?, 'active', ?)`,
      )
      .run(
        session.memberId,
        session.orgId,
        session.userId,
        session.role || "owner",
        now,
      );
  }

  ensureDemoStages(sqlite, session.orgId);
}
