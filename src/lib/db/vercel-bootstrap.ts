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
} as const;

/**
 * Minimal Northridge demo seed for serverless cold starts (/tmp SQLite).
 * Uses deterministic IDs so sessions stay valid across instances.
 */
export function ensureMinimalDemoSeed(
  sqlite: InstanceType<typeof Database>,
): void {
  // Always ensure sources exist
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
  console.log(
    "[bidora] Bootstrapped stable demo workspace in SQLite (serverless)",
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
    return;
  }

  // Prefer stable demo if this is the demo identity
  if (
    session.isDemo ||
    session.email === "demo@bidora.local" ||
    session.userId === DEMO_IDS.userId
  ) {
    seedStableDemo(sqlite);
    return;
  }

  // Recreate stub org matching the JWT ids so pages don't FK-fail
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
