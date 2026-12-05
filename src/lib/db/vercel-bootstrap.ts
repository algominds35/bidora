import type Database from "better-sqlite3";
import { hashSync } from "bcryptjs";
import { nanoid } from "nanoid";
import { DEMO_ORG_SLUG, OPPORTUNITY_STAGES, STAGE_LABELS } from "@/lib/constants";

/**
 * Minimal Northridge demo seed for serverless cold starts (/tmp SQLite).
 * Full `pnpm db:seed` remains the rich local path; this only ensures login works.
 */
export function ensureMinimalDemoSeed(
  sqlite: InstanceType<typeof Database>,
): void {
  const existing = sqlite
    .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
    .get("demo@bidora.local") as { id: string } | undefined;
  if (existing) return;

  const orgId = nanoid();
  const userId = nanoid();
  const memberId = nanoid();
  const officeId = nanoid();
  const now = new Date().toISOString();

  const insertSource = sqlite.prepare(
    `INSERT OR IGNORE INTO opportunity_sources (id, name, base_url) VALUES (?, ?, ?)`,
  );
  insertSource.run("sam_gov", "SAM.gov", "https://sam.gov");
  insertSource.run("manual", "Manual / Invited", null);

  sqlite
    .prepare(
      `INSERT INTO orgs (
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
      `INSERT INTO org_offices (id, org_id, name, city, state, country, is_hq)
       VALUES (?, ?, ?, ?, ?, 'US', 1)`,
    )
    .run(officeId, orgId, "Denver HQ", "Denver", "CO");

  sqlite
    .prepare(
      `INSERT INTO users (id, email, full_name, password_hash, auth_provider, created_at)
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
      `INSERT INTO org_members (id, org_id, user_id, role, office_id, status, created_at)
       VALUES (?, ?, ?, 'owner', ?, 'active', ?)`,
    )
    .run(memberId, orgId, userId, officeId, now);

  sqlite
    .prepare(
      `INSERT INTO subscriptions (org_id, status, seat_quantity, plan_key, current_period_end)
       VALUES (?, 'trialing', 25, 'pro', ?)`,
    )
    .run(orgId, new Date(Date.now() + 14 * 86400000).toISOString());

  const oppId = nanoid();
  sqlite
    .prepare(
      `INSERT INTO opportunities (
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

  OPPORTUNITY_STAGES.forEach((key, i) => {
    sqlite
      .prepare(
        `INSERT INTO pipeline_stages (id, org_id, stage_key, label, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`,
      )
      .run(nanoid(), orgId, key, STAGE_LABELS[key], i);
  });

  console.log(
    "[bidora] Bootstrapped minimal demo workspace in SQLite (serverless cold start)",
  );
}
