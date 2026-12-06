import type Database from "better-sqlite3";
import { hashSync } from "bcryptjs";
import { DEMO_ORG_SLUG, OPPORTUNITY_STAGES, STAGE_LABELS } from "@/lib/constants";
import type { SessionPayload } from "@/lib/auth/session";
import {
  DEMO_PERSONNEL_LIBRARY,
  DEMO_PROJECT_LIBRARY,
} from "@/lib/db/demo-firm-library";

/** Stable IDs so every Vercel /tmp instance seeds the same demo row keys. */
export const DEMO_IDS = {
  orgId: "demo_org_northridge",
  userId: "demo_user_alex",
  memberId: "demo_member_owner",
  officeId: "demo_office_hq",
} as const;

/** Row ids scoped to org — avoids INSERT OR IGNORE skipping when JWT org ≠ canonical demo org. */
function demoRowId(kind: string, orgId: string): string {
  const raw = `${kind}_${orgId}`.replace(/[^a-zA-Z0-9_]/g, "_");
  return raw.slice(0, 64);
}

/** Stable SF 330 package id so every Vercel /tmp instance shares the same URL key. */
export function stableDemoApplicationId(
  externalId: string,
  orgId: string,
): string {
  return demoRowId(`app_${externalId}`, orgId);
}

/** External ids that always get a seeded SF 330 draft in the Northridge demo. */
export const DEMO_SF330_EXTERNAL_IDS = [
  "DEMO-SAM-018", // Space Force Training Facility Design (primary demo package)
  "DEMO-SAM-010", // Go-stage path
  "DEMO-SAM-021", // Go-stage path
] as const;

/**
 * Northridge demo seed for serverless cold starts (/tmp SQLite).
 * Deterministic IDs keep sessions valid across instances; library rows
 * make Projects / People / Pipeline usable without a full local seed.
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
  const { orgId, userId, memberId, officeId } = DEMO_IDS;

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

  ensureDemoStages(sqlite, orgId);
  ensureDemoLibrary(sqlite, orgId, officeId, memberId);
  console.log(
    "[bidora] Bootstrapped stable demo workspace in SQLite (serverless)",
  );
}

/**
 * Past projects + people + synthetic jobs for a demo org.
 * IDs are scoped to orgId so a JWT on a non-canonical demo org still gets rows.
 */
function ensureDemoLibrary(
  sqlite: InstanceType<typeof Database>,
  orgId: string,
  officeId: string,
  memberId: string,
) {
  const now = new Date().toISOString();

  // Ensure an office row exists for this org (FK-safe for people)
  const office =
    (
      sqlite
        .prepare(
          `SELECT id FROM org_offices WHERE org_id = ? ORDER BY is_hq DESC LIMIT 1`,
        )
        .get(orgId) as { id: string } | undefined
    )?.id || officeId;

  if (
    !sqlite.prepare(`SELECT id FROM org_offices WHERE id = ?`).get(office)
  ) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO org_offices (id, org_id, name, city, state, country, is_hq)
         VALUES (?, ?, ?, ?, ?, 'US', 1)`,
      )
      .run(office, orgId, "Denver HQ", "Denver", "CO");
  }

  const insertProject = sqlite.prepare(
    `INSERT OR IGNORE INTO projects (
      id, org_id, name, owner_client, location_city, location_state, completion_year,
      construction_cost, firm_fee, firm_role, typology, disciplines, scope_summary,
      relevance_tags, completeness_score, review_status, import_source, is_synthetic,
      cover_image_url, square_footage, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'demo', 1, ?, ?, ?, ?)`,
  );
  DEMO_PROJECT_LIBRARY.forEach((p, idx) => {
    insertProject.run(
      demoRowId(`proj_${idx}_${p.typology}`, orgId),
      orgId,
      p.name,
      p.ownerClient,
      p.locationCity,
      p.locationState,
      p.completionYear,
      p.constructionCost,
      p.firmFee,
      p.firmRole,
      p.typology,
      JSON.stringify([...p.disciplines]),
      p.scopeSummary,
      JSON.stringify([...p.relevanceTags]),
      80,
      p.coverImageUrl,
      p.squareFootage,
      now,
      now,
    );
  });

  // Refresh photos/media on existing demo projects (legacy SVG → photographs).
  const updateProjectMedia = sqlite.prepare(
    `UPDATE projects SET cover_image_url = ?, firm_role = COALESCE(firm_role, ?),
      scope_summary = COALESCE(scope_summary, ?), updated_at = ?
     WHERE org_id = ? AND name = ?`,
  );
  for (const p of DEMO_PROJECT_LIBRARY) {
    updateProjectMedia.run(
      p.coverImageUrl,
      p.firmRole,
      p.scopeSummary,
      now,
      orgId,
      p.name,
    );
  }

  const insertPerson = sqlite.prepare(
    `INSERT OR IGNORE INTO employees (
      id, org_id, full_name, title, office_id, years_experience, years_with_firm,
      disciplines, licenses, resume_summary, review_status, import_source,
      is_synthetic, is_active, photo_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', 'demo', 1, 1, ?)`,
  );
  DEMO_PERSONNEL_LIBRARY.forEach((person, idx) => {
    insertPerson.run(
      demoRowId(`emp_${idx}`, orgId),
      orgId,
      person.fullName,
      person.title,
      office,
      person.yearsExperience,
      person.yearsWithFirm,
      JSON.stringify([...person.disciplines]),
      JSON.stringify([...person.licenses]),
      person.resumeSummary,
      person.photoUrl,
    );
  });

  const updatePersonMedia = sqlite.prepare(
    `UPDATE employees SET photo_url = ?, licenses = ?, resume_summary = ?,
      disciplines = ?, years_experience = ?, updated_at = ?
     WHERE org_id = ? AND full_name = ?`,
  );
  for (const person of DEMO_PERSONNEL_LIBRARY) {
    updatePersonMedia.run(
      person.photoUrl,
      JSON.stringify([...person.licenses]),
      person.resumeSummary,
      JSON.stringify([...person.disciplines]),
      person.yearsExperience,
      now,
      orgId,
      person.fullName,
    );
  }

  // Authorized representative for SF 330 Sections B / I (never auto-signs).
  sqlite
    .prepare(
      `UPDATE orgs SET authorized_reps = COALESCE(NULLIF(authorized_reps, ''), ?), updated_at = ?
       WHERE id = ?`,
    )
    .run(
      JSON.stringify([
        {
          fullName: "Alex Rivera",
          title: "Managing Principal",
          email: "demo@bidora.local",
          phone: "303-555-0142",
        },
      ]),
      now,
      orgId,
    );

  // Verified project–personnel links so Section G matrix is not empty for demos.
  const linkPe = sqlite.prepare(
    `INSERT OR IGNORE INTO project_employees (project_id, employee_id, role_on_project)
     VALUES (?, ?, ?)`,
  );
  const demoLinks: Array<[number, number, string]> = [
    [0, 0, "Project Architect"],
    [0, 1, "Structural Lead"],
    [1, 0, "Design Principal"],
    [1, 2, "Proposal Manager"],
    [2, 0, "Principal-in-Charge"],
    [2, 3, "MEP Lead"],
  ];
  for (const [pIdx, eIdx, role] of demoLinks) {
    const p = DEMO_PROJECT_LIBRARY[pIdx];
    const e = DEMO_PERSONNEL_LIBRARY[eIdx];
    if (!p || !e) continue;
    linkPe.run(
      demoRowId(`proj_${pIdx}_${p.typology}`, orgId),
      demoRowId(`emp_${eIdx}`, orgId),
      role,
    );
  }

  // Synthetic jobs (Pipeline + Discover). Scoped ids so every demo JWT org gets them.
  const insertOpp = sqlite.prepare(
    `INSERT OR IGNORE INTO opportunities (
      id, org_id, source_id, external_id, title, agency, location, due_at,
      naics, psc, summary, stage, owner_member_id, fit_score, notice_type,
      solicitation_number, estimated_value, is_synthetic, saved_at, created_at, updated_at
    ) VALUES (?, ?, 'sam_gov', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
  );

  const synthOpps: Array<{
    key: string;
    externalId: string;
    title: string;
    agency: string;
    location: string;
    dueDays: number;
    naics: string[];
    psc: string[];
    summary: string;
    stage: string;
    fit: number | null;
    noticeType: string;
    value?: number;
  }> = [
    {
      key: "opp_sam_001",
      externalId: "DEMO-SAM-001",
      title: "A/E Services — Regional Medical Center Modernization",
      agency: "Dept. of Veterans Affairs",
      location: "Denver, CO",
      dueDays: 21,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "Indefinite-delivery A/E for medical facility modernization. SF 330 Part I required.",
      stage: "triage",
      fit: 86,
      noticeType: "Solicitation",
      value: 4_200_000,
    },
    {
      key: "opp_sam_002",
      externalId: "DEMO-SAM-002",
      title: "Indefinite Delivery A/E — Multi-State Transportation Corridor",
      agency: "Federal Highway Administration",
      location: "Denver, CO / Multi-state",
      dueDays: 35,
      naics: ["541330"],
      psc: ["C211"],
      summary:
        "Sources sought for multi-discipline A/E on corridor improvements.",
      stage: "new",
      fit: 71,
      noticeType: "Sources Sought",
      value: 12_500_000,
    },
    {
      key: "opp_sam_003",
      externalId: "DEMO-SAM-003",
      title: "Design-Build Bridging Documents — Courthouse Annex",
      agency: "General Services Administration",
      location: "Lakewood, CO",
      dueDays: 14,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Bridging A/E for annex renovation including courtroom security and HVAC upgrade.",
      stage: "triage",
      fit: 78,
      noticeType: "Solicitation",
      value: 1_800_000,
    },
    {
      key: "opp_sam_004",
      externalId: "DEMO-SAM-004",
      title: "Campus Master Plan Update — Air Force Academy",
      agency: "Dept. of the Air Force",
      location: "Colorado Springs, CO",
      dueDays: 42,
      naics: ["541320"],
      psc: ["C211"],
      summary:
        "Planning and A/E for 20-year campus facilities master plan refresh.",
      stage: "new",
      fit: 64,
      noticeType: "Presolicitation",
      value: 950_000,
    },
    {
      key: "opp_sam_005",
      externalId: "DEMO-SAM-005",
      title: "Outpatient Clinic Expansion — Design Services",
      agency: "Dept. of Veterans Affairs",
      location: "Aurora, CO",
      dueDays: 18,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "Full A/E for 28,000 SF clinic expansion; exam, imaging, and pharmacy suites.",
      stage: "go",
      fit: 91,
      noticeType: "Solicitation",
      value: 3_600_000,
    },
    {
      key: "opp_sam_006",
      externalId: "DEMO-SAM-006",
      title: "STEM Building A/E — Community College System",
      agency: "Colorado Community College System",
      location: "Westminster, CO",
      dueDays: 28,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Architecture and MEP for new STEM instructional building with labs.",
      stage: "pursuit",
      fit: 88,
      noticeType: "RFP",
      value: 4_100_000,
    },
    {
      key: "opp_sam_007",
      externalId: "DEMO-SAM-007",
      title: "Transit Center Modernization — Structural Assessment",
      agency: "Regional Transportation District",
      location: "Denver, CO",
      dueDays: 9,
      naics: ["541330"],
      psc: ["C1AA"],
      summary:
        "Structural and civil assessment for downtown transit center retrofit.",
      stage: "submitted",
      fit: 74,
      noticeType: "Solicitation",
      value: 620_000,
    },
    {
      key: "opp_sam_008",
      externalId: "DEMO-SAM-008",
      title: "National Park Visitor Center Rehabilitation",
      agency: "National Park Service",
      location: "Estes Park, CO",
      dueDays: 55,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "Historic rehabilitation A/E for visitor center and accessibility upgrades.",
      stage: "new",
      fit: 69,
      noticeType: "Sources Sought",
      value: 1_450_000,
    },
    {
      key: "opp_sam_009",
      externalId: "DEMO-SAM-009",
      title: "Water Treatment Plant Expansion — Civil/Process Design",
      agency: "Bureau of Reclamation",
      location: "Loveland, CO",
      dueDays: 33,
      naics: ["541330"],
      psc: ["C1AB"],
      summary:
        "Civil and process engineering for WTP capacity expansion to 40 MGD.",
      stage: "triage",
      fit: 62,
      noticeType: "Solicitation",
      value: 5_800_000,
    },
    {
      key: "opp_sam_010",
      externalId: "DEMO-SAM-010",
      title: "Federal Courthouse Security Envelope Upgrade",
      agency: "U.S. Marshals Service",
      location: "Denver, CO",
      dueDays: 12,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "A/E for blast-resistant facade and secure circulation redesign.",
      stage: "go",
      fit: 81,
      noticeType: "Solicitation",
      value: 2_100_000,
    },
    {
      key: "opp_sam_011",
      externalId: "DEMO-SAM-011",
      title: "K-12 School Replacement — Design Competition",
      agency: "Denver Public Schools",
      location: "Denver, CO",
      dueDays: 47,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Full-service design for 900-student elementary replacement campus.",
      stage: "new",
      fit: 77,
      noticeType: "RFP",
      value: 6_200_000,
    },
    {
      key: "opp_sam_012",
      externalId: "DEMO-SAM-012",
      title: "Hospital Tower Seismic Retrofit Study",
      agency: "Dept. of Veterans Affairs",
      location: "Grand Junction, CO",
      dueDays: 24,
      naics: ["541330"],
      psc: ["C1AA"],
      summary:
        "Seismic evaluation and conceptual retrofit options for inpatient tower.",
      stage: "triage",
      fit: 83,
      noticeType: "Presolicitation",
      value: 780_000,
    },
    {
      key: "opp_sam_013",
      externalId: "DEMO-SAM-013",
      title: "IDIQ A/E — Mountain District Facilities",
      agency: "U.S. Forest Service",
      location: "Fort Collins, CO",
      dueDays: 40,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "Five-year IDIQ for architecture and engineering across mountain facilities.",
      stage: "go",
      fit: 79,
      noticeType: "Solicitation",
      value: 8_000_000,
    },
    {
      key: "opp_sam_014",
      externalId: "DEMO-SAM-014",
      title: "Airport Terminal Concourse Renovation A/E",
      agency: "City & County of Denver",
      location: "Denver, CO",
      dueDays: 19,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Architecture and MEP for Concourse B gate expansion and finish refresh.",
      stage: "pursuit",
      fit: 72,
      noticeType: "RFP",
      value: 9_400_000,
    },
    {
      key: "opp_sam_015",
      externalId: "DEMO-SAM-015",
      title: "Research Laboratory Fit-Out — NIST Boulder",
      agency: "National Institute of Standards and Technology",
      location: "Boulder, CO",
      dueDays: 31,
      naics: ["541330"],
      psc: ["C211"],
      summary:
        "Lab fit-out design including vibration isolation and clean utilities.",
      stage: "pursuit",
      fit: 85,
      noticeType: "Solicitation",
      value: 3_150_000,
    },
    {
      key: "opp_sam_016",
      externalId: "DEMO-SAM-016",
      title: "Bridge Rehabilitation Package — I-70 Mountain Corridor",
      agency: "Colorado Dept. of Transportation",
      location: "Summit County, CO",
      dueDays: 8,
      naics: ["541330"],
      psc: ["C1AA"],
      summary:
        "Structural design for three bridge rehabilitations on mountain corridor.",
      stage: "submitted",
      fit: 68,
      noticeType: "Solicitation",
      value: 2_750_000,
    },
    {
      key: "opp_sam_017",
      externalId: "DEMO-SAM-017",
      title: "Behavioral Health Center — New Construction A/E",
      agency: "Colorado Dept. of Human Services",
      location: "Pueblo, CO",
      dueDays: 52,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "New 120-bed behavioral health campus; trauma-informed design required.",
      stage: "new",
      fit: 75,
      noticeType: "Sources Sought",
      value: 7_800_000,
    },
    {
      key: "opp_sam_018",
      externalId: "DEMO-SAM-018",
      title: "Space Force Training Facility Design",
      agency: "Dept. of the Air Force",
      location: "Colorado Springs, CO",
      dueDays: 26,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Design services for classified training facility; security clearance preferred.",
      stage: "triage",
      fit: 70,
      noticeType: "Solicitation",
      value: 5_200_000,
    },
    {
      key: "opp_sam_019",
      externalId: "DEMO-SAM-019",
      title: "Municipal Library Expansion — Civic Design",
      agency: "City of Boulder",
      location: "Boulder, CO",
      dueDays: 37,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Civic architecture for downtown library wing and community rooms.",
      stage: "no_go",
      fit: 48,
      noticeType: "RFP",
      value: 1_100_000,
    },
    {
      key: "opp_sam_020",
      externalId: "DEMO-SAM-020",
      title: "Wastewater Lift Station Replacement — Civil Design",
      agency: "Metro Water Recovery",
      location: "Commerce City, CO",
      dueDays: 16,
      naics: ["541330"],
      psc: ["C1AB"],
      summary:
        "Civil/mechanical design for three lift station replacements.",
      stage: "lost",
      fit: 55,
      noticeType: "Solicitation",
      value: 890_000,
    },
    {
      key: "opp_sam_021",
      externalId: "DEMO-SAM-021",
      title: "University Engineering Building — Design-Build Bridging",
      agency: "University of Colorado",
      location: "Boulder, CO",
      dueDays: 44,
      naics: ["541310"],
      psc: ["C211"],
      summary:
        "Bridging documents for 180,000 SF engineering instruction building.",
      stage: "go",
      fit: 84,
      noticeType: "RFP",
      value: 11_200_000,
    },
    {
      key: "opp_sam_022",
      externalId: "DEMO-SAM-022",
      title: "Border Patrol Station Renovation A/E",
      agency: "U.S. Customs and Border Protection",
      location: "Grand Junction, CO",
      dueDays: 22,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Renovation A/E for operations building, kennels, and secure parking.",
      stage: "triage",
      fit: 66,
      noticeType: "Solicitation",
      value: 1_650_000,
    },
    {
      key: "opp_sam_023",
      externalId: "DEMO-SAM-023",
      title: "Fire Station Replacement — Prototype Design",
      agency: "City of Aurora",
      location: "Aurora, CO",
      dueDays: 29,
      naics: ["541310"],
      psc: ["C219"],
      summary:
        "Prototype fire station design adaptable to three future sites.",
      stage: "pursuit",
      fit: 73,
      noticeType: "RFP",
      value: 2_400_000,
    },
    {
      key: "opp_sam_024",
      externalId: "DEMO-SAM-024",
      title: "MEP Commissioning — Federal Campus Portfolio",
      agency: "General Services Administration",
      location: "Denver Metro, CO",
      dueDays: 11,
      naics: ["541330"],
      psc: ["C1DZ"],
      summary:
        "Independent commissioning agent for five federal office buildings.",
      stage: "submitted",
      fit: 61,
      noticeType: "Solicitation",
      value: 540_000,
    },
    {
      key: "opp_sam_025",
      externalId: "DEMO-SAM-025",
      title: "Affordable Housing Community — Master Planning",
      agency: "Colorado Housing and Finance Authority",
      location: "Thornton, CO",
      dueDays: 60,
      naics: ["541320"],
      psc: ["C211"],
      summary:
        "Master planning and schematic design for 220-unit mixed-income community.",
      stage: "new",
      fit: 58,
      noticeType: "Presolicitation",
      value: 1_950_000,
    },
    {
      key: "opp_sam_026",
      externalId: "DEMO-SAM-026",
      title: "Data Center Cooling Plant Upgrade — Engineering",
      agency: "Defense Information Systems Agency",
      location: "Colorado Springs, CO",
      dueDays: 15,
      naics: ["541330"],
      psc: ["C1DZ"],
      summary:
        "Mechanical/electrical design for chilled-water plant capacity increase.",
      stage: "triage",
      fit: 67,
      noticeType: "Solicitation",
      value: 3_300_000,
    },
  ];

  for (const opp of synthOpps) {
    const dueAt = new Date(
      Date.now() + opp.dueDays * 86400000,
    ).toISOString();
    insertOpp.run(
      demoRowId(opp.key, orgId),
      orgId,
      opp.externalId,
      opp.title,
      opp.agency,
      opp.location,
      dueAt,
      JSON.stringify(opp.naics),
      JSON.stringify(opp.psc),
      `[SYNTHETIC DEMO — not live SAM.gov] ${opp.summary}`,
      opp.stage,
      memberId || null,
      opp.fit,
      opp.noticeType,
      opp.externalId,
      opp.value ?? null,
      now,
      now,
      now,
    );
  }

  // Heal any demo rows that were seeded with the non-pipeline "qualify" stage.
  const healStage = sqlite.prepare(
    `UPDATE opportunities SET stage = ?, updated_at = ?
     WHERE org_id = ? AND is_synthetic = 1 AND stage = 'qualify' AND external_id = ?`,
  );
  const qualifyHeals: Array<{ externalId: string; stage: string }> = [
    { externalId: "DEMO-SAM-003", stage: "triage" },
    { externalId: "DEMO-SAM-010", stage: "go" },
    { externalId: "DEMO-SAM-015", stage: "pursuit" },
    { externalId: "DEMO-SAM-022", stage: "triage" },
  ];
  for (const h of qualifyHeals) {
    healStage.run(h.stage, now, orgId, h.externalId);
  }

  ensureDemoSf330Applications(sqlite, orgId, memberId);
}

/**
 * Seed deterministic SF 330 drafts + library links for demo solicitations.
 * Without stable ids, Server Actions on a different Vercel instance look up a
 * nanoid from another /tmp DB and return "Application not found."
 */
function ensureDemoSf330Applications(
  sqlite: InstanceType<typeof Database>,
  orgId: string,
  memberId: string,
) {
  const now = new Date().toISOString();
  const checklist = JSON.stringify([
    {
      key: "select_projects",
      label: "Select example projects (Section F)",
      done: true,
      required: true,
    },
    {
      key: "select_personnel",
      label: "Select key personnel (Section E)",
      done: true,
      required: true,
    },
    {
      key: "review_part1",
      label: "Review Part I sections A–H",
      done: false,
      required: true,
    },
    {
      key: "review_part2",
      label: "Review Part II firm qualifications",
      done: false,
      required: true,
    },
    {
      key: "compliance_pass",
      label: "Resolve blocking compliance issues",
      done: false,
      required: true,
    },
    {
      key: "human_approve",
      label: "Human approval before finalize",
      done: false,
      required: true,
    },
    {
      key: "export_package",
      label: "Export versioned package (PDF/ZIP)",
      done: false,
      required: false,
    },
  ]);

  const insertApp = sqlite.prepare(
    `INSERT OR IGNORE INTO applications (
      id, org_id, opportunity_id, title, status, form_type, due_at,
      created_by, checklist, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 'draft', 'sf330', ?, ?, ?, ?, ?)`,
  );

  const projectIds = DEMO_PROJECT_LIBRARY.slice(0, 3).map((p, idx) =>
    demoRowId(`proj_${idx}_${p.typology}`, orgId),
  );
  const employeeIds = DEMO_PERSONNEL_LIBRARY.slice(0, 3).map((_, idx) =>
    demoRowId(`emp_${idx}`, orgId),
  );

  for (const externalId of DEMO_SF330_EXTERNAL_IDS) {
    const opp = sqlite
      .prepare(
        `SELECT id, title, due_at FROM opportunities
         WHERE org_id = ? AND external_id = ? LIMIT 1`,
      )
      .get(orgId, externalId) as
      | { id: string; title: string; due_at: string | null }
      | undefined;
    if (!opp) continue;

    const appId = stableDemoApplicationId(externalId, orgId);
    const existingByOpp = sqlite
      .prepare(
        `SELECT id FROM applications WHERE org_id = ? AND opportunity_id = ? LIMIT 1`,
      )
      .get(orgId, opp.id) as { id: string } | undefined;

    // Prefer the stable id. If a nanoid draft already exists for this opp on
    // this instance, keep it (local seed) — resolve layer maps stale URLs.
    if (existingByOpp && existingByOpp.id !== appId) {
      continue;
    }

    insertApp.run(
      appId,
      orgId,
      opp.id,
      `SF 330 — ${opp.title.slice(0, 60)}`,
      opp.due_at,
      DEMO_IDS.userId,
      checklist,
      now,
      now,
    );

    const app = sqlite
      .prepare(`SELECT id FROM applications WHERE id = ?`)
      .get(appId) as { id: string } | undefined;
    if (!app) continue;

    const linkCount = sqlite
      .prepare(
        `SELECT COUNT(*) AS c FROM application_projects WHERE application_id = ?`,
      )
      .get(appId) as { c: number };
    if (!linkCount?.c) {
      const insertProj = sqlite.prepare(
        `INSERT OR IGNORE INTO application_projects (application_id, project_id, sort_order)
         VALUES (?, ?, ?)`,
      );
      projectIds.forEach((projectId, i) => {
        insertProj.run(appId, projectId, i);
      });
    }

    const empCount = sqlite
      .prepare(
        `SELECT COUNT(*) AS c FROM application_employees WHERE application_id = ?`,
      )
      .get(appId) as { c: number };
    if (!empCount?.c) {
      const insertEmp = sqlite.prepare(
        `INSERT OR IGNORE INTO application_employees (application_id, employee_id, sort_order)
         VALUES (?, ?, ?)`,
      );
      employeeIds.forEach((employeeId, i) => {
        insertEmp.run(appId, employeeId, i);
      });
    }
  }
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
      .run(demoRowId(`stage_${key}`, orgId), orgId, key, STAGE_LABELS[key], i);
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

function isDemoSession(session: SessionPayload): boolean {
  return (
    session.isDemo ||
    session.email === "demo@bidora.local" ||
    session.userId === DEMO_IDS.userId ||
    session.orgId === DEMO_IDS.orgId
  );
}

/** Create/heal the JWT's own org and fill demo jobs/library into THAT org. */
function hydrateDemoSessionOrg(
  sqlite: InstanceType<typeof Database>,
  session: SessionPayload,
) {
  const now = new Date().toISOString();
  const orgId = session.orgId;
  const officeId = demoRowId("office_hq", orgId);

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
      session.orgName || "Northridge Collaborative",
      session.orgSlug || DEMO_ORG_SLUG,
      session.orgName || "Northridge Collaborative",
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
      session.userId,
      session.email || "demo@bidora.local",
      session.fullName || "Alex Rivera",
      hashSync("demo-password-123", 10),
      now,
    );

  if (session.memberId) {
    sqlite
      .prepare(
        `INSERT OR IGNORE INTO org_members (id, org_id, user_id, role, office_id, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'active', ?)`,
      )
      .run(
        session.memberId,
        orgId,
        session.userId,
        session.role || "owner",
        officeId,
        now,
      );
  }

  ensureDemoStages(sqlite, orgId);
  ensureDemoLibrary(
    sqlite,
    orgId,
    officeId,
    session.memberId || DEMO_IDS.memberId,
  );
}

/**
 * When a request lands on a different Vercel instance, the JWT org may be
 * missing from that instance's /tmp DB. Recreate a compatible demo graph so
 * Pipeline/Discover are not empty and FK inserts do not 500.
 */
export function reconcileSessionOrg(
  sqlite: InstanceType<typeof Database>,
  session: SessionPayload,
): void {
  if (!session.orgId) return;

  const org = sqlite
    .prepare("SELECT id FROM orgs WHERE id = ?")
    .get(session.orgId) as { id: string } | undefined;

  try {
    if (isDemoSession(session)) {
      if (!org) {
        hydrateDemoSessionOrg(sqlite, session);
        return;
      }
      ensureDemoStages(sqlite, session.orgId);
      ensureDemoLibrary(
        sqlite,
        session.orgId,
        DEMO_IDS.officeId,
        session.memberId || DEMO_IDS.memberId,
      );
      return;
    }

    if (!org) {
      const now = new Date().toISOString();
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO orgs (
            id, name, slug, brand_display_name, plan_status, is_demo,
            onboarding_completed_at, created_at, updated_at, disciplines, certifications, primary_naics
          ) VALUES (?, ?, ?, ?, 'trialing', 0, ?, ?, ?, '[]', '{}', '[]')`,
        )
        .run(
          session.orgId,
          session.orgName || "Workspace",
          session.orgSlug || `org-${session.orgId.slice(0, 8)}`,
          session.orgName || "Workspace",
          now,
          now,
          now,
        );
    }

    ensureDemoStages(sqlite, session.orgId);
    ensureSessionUserAndMember(sqlite, session);
  } catch (err) {
    // Never 500 the shell because /tmp reconcile raced — log and continue.
    console.error(
      "[bidora] reconcileSessionOrg failed",
      err instanceof Error ? err.message : err,
    );
  }
}

/** Ensure JWT user/member rows exist on this instance without email UNIQUE crashes. */
function ensureSessionUserAndMember(
  sqlite: InstanceType<typeof Database>,
  session: SessionPayload,
): void {
  if (!session.orgId || !session.userId) return;
  const now = new Date().toISOString();

  const byId = sqlite
    .prepare("SELECT id FROM users WHERE id = ?")
    .get(session.userId) as { id: string } | undefined;
  if (!byId) {
    const byEmail = sqlite
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(session.email) as { id: string } | undefined;
    if (byEmail && byEmail.id !== session.userId) {
      // Email already bound to another row on this instance — keep that row;
      // membership still attaches the JWT user id when possible.
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO users (id, email, full_name, auth_provider, created_at)
           VALUES (?, ?, ?, 'local', ?)`,
        )
        .run(
          session.userId,
          `${session.userId}@reconcile.local`,
          session.fullName,
          now,
        );
    } else {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO users (id, email, full_name, auth_provider, created_at)
           VALUES (?, ?, ?, 'local', ?)`,
        )
        .run(session.userId, session.email, session.fullName, now);
    }
  }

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
}
