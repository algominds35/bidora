import { hashSync } from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { DEMO_ORG_SLUG, OPPORTUNITY_STAGES, STAGE_LABELS } from "../constants";
import { db } from "./index";
import fs from "node:fs";
import path from "node:path";
import {
  DEMO_SEEDED_REQUIREMENTS,
  DEMO_SOLICITATION_TEXT,
} from "../analysis/demo-solicitation";
import { extractRequirementsHeuristic } from "../analysis/extract";
import {
  applications,
  applicationPartners,
  auditLogs,
  documentChunks,
  documents,
  employees,
  onboardingProgress,
  opportunities,
  opportunityComments,
  opportunityEvents,
  opportunityRequirements,
  opportunitySources,
  opportunityTasks,
  orgMembers,
  orgOffices,
  orgs,
  pipelineStages,
  projectEmployees,
  projects,
  searchProfiles,
  subscriptions,
  users,
} from "./schema";
import { scoreProjectCompleteness } from "../library/completeness";
import { populateApplicationFromLibrary } from "../applications/populate";
import { persistComplianceChecks } from "../applications/compliance";
import { DEFAULT_CHECKLIST } from "../applications/sf330";
import { syncAmendmentNotifications } from "../notifications/service";
import {
  DEMO_PERSONNEL_LIBRARY,
  DEMO_PROJECT_LIBRARY,
} from "./demo-firm-library";

/** Isolated demo workspace — synthetic Northridge Collaborative A/E firm */

async function seed() {
  // Ensure sources exist
  const sources = [
    { id: "sam_gov", name: "SAM.gov", baseUrl: "https://sam.gov" },
    { id: "manual", name: "Manual / Invited", baseUrl: null },
  ];
  for (const s of sources) {
    const existing = db
      .select()
      .from(opportunitySources)
      .where(eq(opportunitySources.id, s.id))
      .get();
    if (!existing) {
      db.insert(opportunitySources).values(s).run();
    }
  }

  let demoOrg = db
    .select()
    .from(orgs)
    .where(eq(orgs.slug, DEMO_ORG_SLUG))
    .get();

  if (!demoOrg) {
    const orgId = nanoid();
    db.insert(orgs)
      .values({
        id: orgId,
        name: "Northridge Collaborative",
        slug: DEMO_ORG_SLUG,
        brandDisplayName: "Northridge Collaborative",
        uei: "DEMO123UEI456",
        cageCode: "1DEMO",
        primaryNaics: JSON.stringify(["541310", "541330"]),
        certifications: JSON.stringify({ dbe: false, wbe: false, sdvosb: false }),
        disciplines: JSON.stringify([
          "architecture",
          "civil",
          "structural",
          "mep",
        ]),
        planStatus: "trialing",
        onboardingCompletedAt: new Date().toISOString(),
        isDemo: true,
      })
      .run();

    demoOrg = db.select().from(orgs).where(eq(orgs.id, orgId)).get()!;

    const hqId = nanoid();
    db.insert(orgOffices)
      .values({
        id: hqId,
        orgId,
        name: "Denver HQ",
        city: "Denver",
        state: "CO",
        country: "US",
        isHq: true,
      })
      .run();

    db.insert(orgOffices)
      .values({
        id: nanoid(),
        orgId,
        name: "Austin Studio",
        city: "Austin",
        state: "TX",
        country: "US",
        isHq: false,
      })
      .run();

    const demoUserId = nanoid();
    db.insert(users)
      .values({
        id: demoUserId,
        email: "demo@bidora.local",
        fullName: "Alex Rivera",
        passwordHash: hashSync("demo-password-123", 10),
        authProvider: "local",
      })
      .run();

    const memberId = nanoid();
    db.insert(orgMembers)
      .values({
        id: memberId,
        orgId,
        userId: demoUserId,
        role: "owner",
        officeId: hqId,
        status: "active",
      })
      .run();

    db.insert(subscriptions)
      .values({
        orgId,
        status: "trialing",
        seatQuantity: 25,
        currentPeriodEnd: new Date(
          Date.now() + 14 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      })
      .run();

    const projectRows = [
      {
        name: "Mountain View VA Outpatient Clinic Expansion",
        ownerClient: "Dept. of Veterans Affairs",
        locationCity: "Aurora",
        locationState: "CO",
        completionYear: 2023,
        constructionCost: 48_000_000,
        firmFee: 3_200_000,
        firmRole: "prime",
        typology: "healthcare",
        disciplines: ["architecture", "mep"],
        scopeSummary:
          "40,000 SF outpatient clinic expansion including exam suites and pharmacy.",
        completenessScore: 82,
      },
      {
        name: "Front Range Community College STEM Building",
        ownerClient: "Colorado Community College System",
        locationCity: "Westminster",
        locationState: "CO",
        completionYear: 2022,
        constructionCost: 62_000_000,
        firmFee: 4_100_000,
        firmRole: "prime",
        typology: "education",
        disciplines: ["architecture", "structural", "civil"],
        scopeSummary:
          "New STEM academic building with labs, collaborative learning, and plaza.",
        completenessScore: 74,
      },
      {
        name: "City of Boulder Civic Campus Renovation",
        ownerClient: "City of Boulder",
        locationCity: "Boulder",
        locationState: "CO",
        completionYear: 2021,
        constructionCost: 28_500_000,
        firmFee: 1_850_000,
        firmRole: "prime",
        typology: "civic",
        disciplines: ["architecture", "civil"],
        scopeSummary: "Phased renovation of civic campus with accessibility upgrades.",
        completenessScore: 68,
      },
    ];

    for (const p of projectRows) {
      db.insert(projects)
        .values({
          id: nanoid(),
          orgId,
          name: p.name,
          ownerClient: p.ownerClient,
          locationCity: p.locationCity,
          locationState: p.locationState,
          completionYear: p.completionYear,
          constructionCost: p.constructionCost,
          firmFee: p.firmFee,
          firmRole: p.firmRole,
          typology: p.typology,
          disciplines: JSON.stringify(p.disciplines),
          scopeSummary: p.scopeSummary,
          relevanceTags: JSON.stringify([p.typology, "federal-adjacent"]),
          completenessScore: p.completenessScore,
        })
        .run();
    }

    const people = [
      {
        fullName: "Jordan Blake",
        title: "Principal Architect",
        yearsExperience: 22,
        yearsWithFirm: 11,
        disciplines: ["architecture"],
      },
      {
        fullName: "Sam Okonkwo",
        title: "Structural Engineering Lead",
        yearsExperience: 18,
        yearsWithFirm: 7,
        disciplines: ["structural"],
      },
      {
        fullName: "Casey Nguyen",
        title: "Proposal Manager",
        yearsExperience: 12,
        yearsWithFirm: 5,
        disciplines: ["architecture"],
      },
    ];

    for (const person of people) {
      db.insert(employees)
        .values({
          id: nanoid(),
          orgId,
          fullName: person.fullName,
          title: person.title,
          officeId: hqId,
          yearsExperience: person.yearsExperience,
          yearsWithFirm: person.yearsWithFirm,
          disciplines: JSON.stringify(person.disciplines),
          licenses: JSON.stringify([{ state: "CO", type: "PE/RA" }]),
          resumeSummary: `${person.title} with ${person.yearsExperience} years of experience.`,
          isActive: true,
        })
        .run();
    }

    const oppDefs = [
      {
        externalId: "DEMO-SAM-001",
        title: "A/E Services — Regional Medical Center Modernization",
        agency: "Dept. of Veterans Affairs",
        location: "Denver, CO",
        stage: "triage",
        fitScore: 86,
        setAside: "Unrestricted",
        summary:
          "Indefinite-delivery A/E services for medical facility modernization. SF 330 Part I required.",
        dueAt: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        externalId: "DEMO-SAM-002",
        title: "Qualifications-Based Selection — Federal Courthouse Annex",
        agency: "GSA Public Buildings Service",
        location: "Salt Lake City, UT",
        stage: "new",
        fitScore: 71,
        setAside: "Total Small Business",
        summary:
          "Brooks Act QBS for annex programming and design. Past performance within 10 years preferred.",
        dueAt: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        externalId: "DEMO-MANUAL-001",
        title: "Invited RFP — Municipal Transit Hub Design",
        agency: "City & County of Denver",
        location: "Denver, CO",
        stage: "go",
        fitScore: 79,
        setAside: null,
        summary: "Invited qualifications package for transit-oriented civic hub.",
        dueAt: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString(),
        sourceId: "manual",
      },
    ];

    for (const o of oppDefs) {
      const oppId = nanoid();
      const sourceId = o.sourceId ?? "sam_gov";
      db.insert(opportunities)
        .values({
          id: oppId,
          orgId,
          sourceId,
          externalId: o.externalId,
          title: o.title,
          agency: o.agency,
          location: o.location,
          postedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          dueAt: o.dueAt,
          naics: JSON.stringify(["541310"]),
          psc: JSON.stringify(["C211"]),
          setAside: o.setAside,
          estimatedValue: 2_500_000,
          summary: `[SYNTHETIC DEMO — not live SAM.gov] ${o.summary}`,
          stage: o.stage,
          ownerMemberId: memberId,
          fitScore: o.fitScore,
          noticeType: sourceId === "manual" ? "Invited RFP" : "Solicitation",
          solicitationNumber: o.externalId,
          isSynthetic: true,
          savedAt: new Date().toISOString(),
        })
        .run();

      if (o.externalId === "DEMO-SAM-001") {
        db.insert(opportunityEvents)
          .values({
            id: nanoid(),
            orgId,
            opportunityId: oppId,
            eventType: "amendment",
            title: "Synthetic amendment note",
            body: "Demo amendment event for procedure-updates UI (not a live SAM notice).",
            occurredAt: new Date().toISOString(),
          })
          .run();
      }

      if (o.stage === "go") {
        db.insert(applications)
          .values({
            id: nanoid(),
            orgId,
            opportunityId: oppId,
            title: `SF 330 — ${o.title.slice(0, 48)}`,
            status: "draft",
            formType: "sf330",
            dueAt: o.dueAt,
            createdBy: demoUserId,
          })
          .run();
      }
    }

    db.insert(searchProfiles)
      .values({
        id: nanoid(),
        orgId,
        name: "A/E Colorado & Utah",
        keywords: "architecture engineering SF 330 QBS",
        disciplines: JSON.stringify(["architecture", "civil", "structural"]),
        states: JSON.stringify(["CO", "UT"]),
        naics: JSON.stringify(["541310", "541330"]),
        psc: JSON.stringify(["C211"]),
        setAside: null,
        sources: JSON.stringify(["sam_gov", "manual"]),
        isActive: true,
        createdBy: demoUserId,
      })
      .run();

    db.insert(auditLogs)
      .values({
        id: nanoid(),
        orgId,
        actorUserId: demoUserId,
        action: "demo.seed",
        entityType: "org",
        entityId: orgId,
        meta: JSON.stringify({ note: "Synthetic demo workspace seeded" }),
      })
      .run();

    console.log("Seeded demo org Northridge Collaborative");
    console.log("  Login: demo@bidora.local / demo-password-123");
  } else {
    // Phase 2 upgrades for existing demo org
    const orgId = demoOrg.id;
    const existingOpps = db
      .select()
      .from(opportunities)
      .where(eq(opportunities.orgId, orgId))
      .all();
    for (const o of existingOpps) {
      db.update(opportunities)
        .set({
          isSynthetic: true,
          psc: o.psc || JSON.stringify(["C211"]),
          solicitationNumber: o.solicitationNumber || o.externalId,
          noticeType:
            o.noticeType ||
            (o.sourceId === "manual" ? "Invited RFP" : "Solicitation"),
          summary: o.summary?.startsWith("[SYNTHETIC DEMO")
            ? o.summary
            : `[SYNTHETIC DEMO — not live SAM.gov] ${o.summary || ""}`.trim(),
          savedAt: o.savedAt || new Date().toISOString(),
        })
        .where(eq(opportunities.id, o.id))
        .run();
    }

    const profileCount = db
      .select()
      .from(searchProfiles)
      .where(eq(searchProfiles.orgId, orgId))
      .all();
    if (profileCount.length === 0) {
      const owner = db
        .select()
        .from(orgMembers)
        .where(eq(orgMembers.orgId, orgId))
        .all()[0];
      db.insert(searchProfiles)
        .values({
          id: nanoid(),
          orgId,
          name: "A/E Colorado & Utah",
          keywords: "architecture engineering SF 330 QBS",
          disciplines: JSON.stringify(["architecture", "civil", "structural"]),
          states: JSON.stringify(["CO", "UT"]),
          naics: JSON.stringify(["541310", "541330"]),
          psc: JSON.stringify(["C211"]),
          sources: JSON.stringify(["sam_gov", "manual"]),
          isActive: true,
          createdBy: owner?.userId,
        })
        .run();
    }

    // Ensure at least one synthetic amendment event exists
    const anyOpp = existingOpps[0];
    if (anyOpp) {
      const events = db
        .select()
        .from(opportunityEvents)
        .where(eq(opportunityEvents.orgId, orgId))
        .all();
      if (events.length === 0) {
        db.insert(opportunityEvents)
          .values({
            id: nanoid(),
            orgId,
            opportunityId: anyOpp.id,
            eventType: "amendment",
            title: "Synthetic amendment note",
            body: "Demo amendment event for procedure-updates UI (not a live SAM notice).",
            occurredAt: new Date().toISOString(),
          })
          .run();
      }
    }

    console.log("Demo org already present — applied Phase 2 synthetic flags / profiles");
  }

  enrichPhase3Demo(demoOrg.id);
  enrichPhase4Demo(demoOrg.id);
  enrichPhase5Demo(demoOrg.id);
  enrichCoreEightDemo(demoOrg.id);
}

function enrichPhase3Demo(orgId: string) {
  db.update(orgs)
    .set({
      samRegistrationStatus: "active",
      samExpiration: new Date(
        Date.now() + 200 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      insurance: JSON.stringify({
        general_liability: "SYN-GL-001",
        professional_liability: "SYN-PL-001",
        workers_comp: "SYN-WC-001",
      }),
      authorizedReps: JSON.stringify([
        {
          fullName: "Alex Rivera",
          title: "Principal / Owner",
          email: "demo@bidora.local",
        },
      ]),
      certifications: JSON.stringify({
        dbe: false,
        wbe: false,
        sdvosb: false,
        small_business: true,
        hubzone: false,
        eight_a: false,
      }),
      legalEntityType: "LLC",
      yearEstablished: 2008,
      employeeCountBand: "50-100",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(orgs.id, orgId))
    .run();

  // Mark existing projects synthetic + recompute completeness + fill gaps
  const existingProjects = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all();
  const coverByName = new Map(
    DEMO_PROJECT_LIBRARY.map((p) => [p.name.toLowerCase(), p.coverImageUrl]),
  );
  for (const p of existingProjects) {
    const matchedCover = coverByName.get(p.name.toLowerCase());
    // Also fuzzy-match when older seeds appended "(Synthetic)"
    const fuzzyCover =
      matchedCover ||
      DEMO_PROJECT_LIBRARY.find((d) =>
        p.name.toLowerCase().includes(d.name.toLowerCase().slice(0, 24)),
      )?.coverImageUrl;
    const demoMeta = DEMO_PROJECT_LIBRARY.find(
      (d) =>
        p.name.toLowerCase() === d.name.toLowerCase() ||
        p.name.toLowerCase().includes(d.name.toLowerCase().slice(0, 24)),
    );
    const next = {
      ...p,
      ownerType: p.ownerType || demoMeta?.ownerType || "federal",
      firmRole: p.firmRole || demoMeta?.firmRole || "prime",
      clientContact: p.clientContact || "Synthetic POC",
      squareFootage: p.squareFootage || demoMeta?.squareFootage || 40000,
      isSynthetic: true,
      importSource: p.importSource || "demo",
      reviewStatus: p.reviewStatus || "verified",
      relevanceTags:
        p.relevanceTags ||
        (demoMeta
          ? JSON.stringify([...demoMeta.relevanceTags])
          : JSON.stringify(["healthcare", "federal-adjacent"])),
      // Prefer current demo photograph assets over legacy SVG placeholders.
      coverImageUrl: fuzzyCover || p.coverImageUrl || null,
    };
    const score = scoreProjectCompleteness(next);
    db.update(projects)
      .set({
        ownerType: next.ownerType,
        firmRole: next.firmRole,
        clientContact: next.clientContact,
        squareFootage: next.squareFootage,
        isSynthetic: true,
        importSource: next.importSource,
        reviewStatus: next.reviewStatus,
        relevanceTags: next.relevanceTags,
        coverImageUrl: next.coverImageUrl,
        completenessScore: score.score,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(projects.id, p.id))
      .run();
  }

  // Ensure full demonstration library (10 projects) — additive, never deletes live records.
  {
    const names = new Set(
      db
        .select()
        .from(projects)
        .where(eq(projects.orgId, orgId))
        .all()
        .map((p) => p.name.toLowerCase()),
    );
    for (const e of DEMO_PROJECT_LIBRARY) {
      if (names.has(e.name.toLowerCase())) continue;
      const payload = {
        name: e.name,
        ownerClient: e.ownerClient,
        clientContact: "Demo Contact",
        locationCity: e.locationCity,
        locationState: e.locationState,
        completionYear: e.completionYear,
        constructionCost: e.constructionCost,
        firmFee: e.firmFee,
        firmRole: "prime",
        typology: e.typology,
        ownerType: e.ownerType,
        squareFootage: e.squareFootage ?? undefined,
        disciplines: JSON.stringify([...e.disciplines]),
        scopeSummary: e.scopeSummary,
        relevanceTags: JSON.stringify([e.typology, "synthetic", "demo"]),
        sf330ProfileCode: "P07",
        reviewStatus: "verified" as const,
        importSource: "demo",
        isSynthetic: true,
        coverImageUrl: e.coverImageUrl,
      };
      const score = scoreProjectCompleteness(payload);
      db.insert(projects)
        .values({
          id: nanoid(),
          orgId,
          completenessScore: score.score,
          updatedAt: new Date().toISOString(),
          ...payload,
        })
        .run();
      names.add(e.name.toLowerCase());
    }
  }

  const people = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, orgId))
    .all();
  for (const person of people) {
    db.update(employees)
      .set({
        isSynthetic: true,
        importSource: person.importSource || "demo",
        reviewStatus: person.reviewStatus || "verified",
        availability: person.availability || "available",
        certifications:
          person.certifications ||
          JSON.stringify([
            { name: "LEED AP", issuer: "USGBC", expiresAt: "2028-12-01" },
          ]),
        licenses:
          person.licenses ||
          JSON.stringify([
            { state: "CO", type: "RA/PE", expiresAt: "2027-06-30" },
          ]),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(employees.id, person.id))
      .run();
  }

  // Ensure 8 synthetic professional profiles with optional headshots.
  {
    const names = new Set(
      db
        .select()
        .from(employees)
        .where(eq(employees.orgId, orgId))
        .all()
        .map((p) => p.fullName.toLowerCase()),
    );
    for (const person of DEMO_PERSONNEL_LIBRARY) {
      if (names.has(person.fullName.toLowerCase())) {
        const existing = db
          .select()
          .from(employees)
          .where(eq(employees.orgId, orgId))
          .all()
          .find((p) => p.fullName.toLowerCase() === person.fullName.toLowerCase());
        if (existing) {
          db.update(employees)
            .set({
              photoUrl: person.photoUrl,
              licenses: JSON.stringify([...person.licenses]),
              disciplines: JSON.stringify([...person.disciplines]),
              resumeSummary: person.resumeSummary,
              yearsExperience: person.yearsExperience,
              yearsWithFirm: person.yearsWithFirm,
              title: person.title,
              isSynthetic: true,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(employees.id, existing.id))
            .run();
        }
        continue;
      }
      db.insert(employees)
        .values({
          id: nanoid(),
          orgId,
          fullName: person.fullName,
          title: person.title,
          yearsExperience: person.yearsExperience,
          yearsWithFirm: person.yearsWithFirm,
          disciplines: JSON.stringify([...person.disciplines]),
          licenses: JSON.stringify([...person.licenses]),
          certifications: JSON.stringify([
            { name: "LEED AP", issuer: "USGBC", expiresAt: "2028-12-01" },
          ]),
          resumeSummary: person.resumeSummary,
          availability: "available",
          reviewStatus: "verified",
          importSource: "demo",
          isSynthetic: true,
          isActive: true,
          photoUrl: person.photoUrl,
        })
        .run();
      names.add(person.fullName.toLowerCase());
    }
  }

  const refreshedProjects = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all();
  const refreshedPeople = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, orgId))
    .all();
  if (refreshedProjects[0] && refreshedPeople[0]) {
    const existingLink = db
      .select()
      .from(projectEmployees)
      .where(eq(projectEmployees.projectId, refreshedProjects[0].id))
      .all();
    if (existingLink.length === 0) {
      db.insert(projectEmployees)
        .values({
          projectId: refreshedProjects[0].id,
          employeeId: refreshedPeople[0].id,
          roleOnProject: "Project Architect",
        })
        .run();
    }
  }

  console.log("Phase 3 demo enrichment applied (synthetic firm/library data)");
}

function enrichPhase4Demo(orgId: string) {
  // Ensure at least one structured requirement on a Go opportunity for compliance links
  const goOpp = db
    .select()
    .from(opportunities)
    .where(and(eq(opportunities.orgId, orgId), eq(opportunities.stage, "go")))
    .get();

  if (goOpp) {
    const existingReqs = db
      .select()
      .from(opportunityRequirements)
      .where(eq(opportunityRequirements.opportunityId, goOpp.id))
      .all();
    if (existingReqs.length === 0) {
      const reqDefs = [
        {
          category: "personnel",
          label: "Licensed key personnel",
          detail: "Provide resumes of licensed architects/engineers proposed for the contract.",
          isKnockout: true,
        },
        {
          category: "past_performance",
          label: "Relevant past performance",
          detail: "Demonstrate relevant federal or public A/E project experience.",
          isKnockout: false,
        },
        {
          category: "registration",
          label: "Active SAM registration",
          detail: "Prime must maintain active SAM.gov registration with valid UEI.",
          isKnockout: true,
        },
      ];
      for (const r of reqDefs) {
        db.insert(opportunityRequirements)
          .values({
            id: nanoid(),
            orgId,
            opportunityId: goOpp.id,
            category: r.category,
            label: r.label,
            detail: `[SYNTHETIC DEMO] ${r.detail}`,
            isKnockout: r.isKnockout,
            source: "demo",
            confidence: 1,
          })
          .run();
      }
    }

    let app = db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.orgId, orgId),
          eq(applications.opportunityId, goOpp.id),
        ),
      )
      .get();

    if (!app) {
      const id = nanoid();
      const member = db
        .select()
        .from(orgMembers)
        .where(eq(orgMembers.orgId, orgId))
        .get();
      db.insert(applications)
        .values({
          id,
          orgId,
          opportunityId: goOpp.id,
          title: `SF 330 — ${goOpp.title.slice(0, 60)}`,
          status: "draft",
          formType: "sf330",
          dueAt: goOpp.dueAt,
          createdBy: member?.userId || "demo",
          checklist: JSON.stringify(DEFAULT_CHECKLIST),
        })
        .run();
      app = db.select().from(applications).where(eq(applications.id, id)).get()!;
    } else if (!app.checklist) {
      db.update(applications)
        .set({ checklist: JSON.stringify(DEFAULT_CHECKLIST) })
        .where(eq(applications.id, app.id))
        .run();
    }

    const verifiedProjects = db
      .select()
      .from(projects)
      .where(and(eq(projects.orgId, orgId), eq(projects.reviewStatus, "verified")))
      .all()
      .filter((p) => !p.archivedAt)
      .sort((a, b) => (b.completenessScore || 0) - (a.completenessScore || 0))
      .slice(0, 4);

    const verifiedEmployees = db
      .select()
      .from(employees)
      .where(
        and(
          eq(employees.orgId, orgId),
          eq(employees.reviewStatus, "verified"),
          eq(employees.isActive, true),
        ),
      )
      .all()
      .filter((e) => !e.archivedAt)
      .slice(0, 4);

    populateApplicationFromLibrary({
      applicationId: app.id,
      orgId,
      projectIds: verifiedProjects.map((p) => p.id),
      employeeIds: verifiedEmployees.map((e) => e.id),
    });
    persistComplianceChecks(app.id, orgId);

    const partners = db
      .select()
      .from(applicationPartners)
      .where(eq(applicationPartners.applicationId, app.id))
      .all();
    if (partners.length === 0) {
      db.insert(applicationPartners)
        .values({
          id: nanoid(),
          applicationId: app.id,
          orgId,
          partnerName: "Summit Structural Partners (Synthetic)",
          role: "subconsultant",
          disciplines: JSON.stringify(["structural"]),
          contactName: "Jordan Lee",
          notes: "[SYNTHETIC DEMO] Subconsultant association hook only.",
        })
        .run();
      populateApplicationFromLibrary({ applicationId: app.id, orgId });
    }
  }

  console.log("Phase 4 demo enrichment applied (SF 330 application workspace)");
}

function enrichPhase5Demo(orgId: string) {
  // Pipeline stage defs
  const existingStages = db
    .select()
    .from(pipelineStages)
    .where(eq(pipelineStages.orgId, orgId))
    .all();
  if (existingStages.length === 0) {
    OPPORTUNITY_STAGES.forEach((key, i) => {
      db.insert(pipelineStages)
        .values({
          id: nanoid(),
          orgId,
          stageKey: key,
          label: STAGE_LABELS[key],
          sortOrder: i,
          isActive: true,
        })
        .run();
    });
  }

  const member = db
    .select()
    .from(orgMembers)
    .where(eq(orgMembers.orgId, orgId))
    .get();
  const userId = member?.userId || "demo";

  const goOpp = db
    .select()
    .from(opportunities)
    .where(and(eq(opportunities.orgId, orgId), eq(opportunities.stage, "go")))
    .get();

  if (goOpp && member) {
    db.update(opportunities)
      .set({ ownerMemberId: member.id, updatedAt: new Date().toISOString() })
      .where(eq(opportunities.id, goOpp.id))
      .run();

    const tasks = db
      .select()
      .from(opportunityTasks)
      .where(eq(opportunityTasks.opportunityId, goOpp.id))
      .all();
    if (tasks.length === 0) {
      db.insert(opportunityTasks)
        .values({
          id: nanoid(),
          orgId,
          opportunityId: goOpp.id,
          title: "Confirm Section F project selection",
          status: "open",
          assigneeMemberId: member.id,
          createdBy: userId,
        })
        .run();
      db.insert(opportunityComments)
        .values({
          id: nanoid(),
          orgId,
          opportunityId: goOpp.id,
          authorUserId: userId,
          body: "[SYNTHETIC DEMO] Kickoff comment — coordinate SF 330 draft in Packages.",
        })
        .run();
    }
  }

  // Onboarding progress complete for demo
  const progress = db
    .select()
    .from(onboardingProgress)
    .where(eq(onboardingProgress.orgId, orgId))
    .get();
  if (!progress) {
    db.insert(onboardingProgress)
      .values({
        orgId,
        stepOrg: true,
        stepFirm: true,
        stepSearchProfile: true,
        stepImport: true,
        stepGaps: true,
        stepOpportunities: true,
        completedAt: new Date().toISOString(),
      })
      .run();
  }

  syncAmendmentNotifications(orgId);

  // Subscription plan key
  const sub = db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.orgId, orgId))
    .get();
  if (sub) {
    db.update(subscriptions)
      .set({ planKey: sub.planKey || "pro" })
      .where(eq(subscriptions.orgId, orgId))
      .run();
  } else {
    db.insert(subscriptions)
      .values({
        orgId,
        planKey: "pro",
        seatQuantity: 15,
        status: "trialing",
      })
      .run();
  }

  console.log("Phase 5 demo enrichment applied (collab / notifications / billing)");
}

/** Core Eight: seed cited requirements + fixture solicitation for DEMO-SAM-001. */
function enrichCoreEightDemo(orgId: string) {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.orgId, orgId),
        eq(opportunities.externalId, "DEMO-SAM-001"),
      ),
    )
    .get();
  if (!opp) {
    console.log("Core Eight seed skipped — DEMO-SAM-001 missing");
    return;
  }

  const existingReqs = db
    .select()
    .from(opportunityRequirements)
    .where(eq(opportunityRequirements.opportunityId, opp.id))
    .all();
  if (existingReqs.length === 0) {
    for (const r of DEMO_SEEDED_REQUIREMENTS) {
      db.insert(opportunityRequirements)
        .values({
          id: nanoid(),
          orgId,
          opportunityId: opp.id,
          category: r.category,
          label: r.label,
          detail: r.detail,
          isKnockout: r.isKnockout,
          citationText: r.citationText,
          confidence: r.confidence,
          source: "seed",
        })
        .run();
    }
  }

  const docs = db
    .select()
    .from(documents)
    .where(eq(documents.opportunityId, opp.id))
    .all();
  if (docs.length === 0) {
    const owner = db
      .select()
      .from(orgMembers)
      .where(eq(orgMembers.orgId, orgId))
      .get();
    const storageKey = `org/${orgId}/opportunities/${opp.id}/demo-solicitation.txt`;
    const abs = path.join(
      /*turbopackIgnore: true*/ process.cwd(),
      "data",
      "uploads",
      storageKey,
    );
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, DEMO_SOLICITATION_TEXT, "utf8");

    const docId = nanoid();
    db.insert(documents)
      .values({
        id: docId,
        orgId,
        opportunityId: opp.id,
        kind: "solicitation",
        filename: "demo-va-medical-ae.txt",
        contentType: "text/plain",
        storageKey,
        byteSize: Buffer.byteLength(DEMO_SOLICITATION_TEXT),
        sha256: "synthetic-demo-solicitation",
        parseStatus: "ready",
        pageCount: 1,
        createdBy: owner?.userId || "demo",
      })
      .run();

    const chunks = DEMO_SOLICITATION_TEXT.match(/[\s\S]{1,1200}/g) || [
      DEMO_SOLICITATION_TEXT,
    ];
    chunks.forEach((chunk, idx) => {
      db.insert(documentChunks)
        .values({
          id: nanoid(),
          orgId,
          documentId: docId,
          pageFrom: 1,
          pageTo: 1,
          chunkIndex: idx,
          text: chunk,
          tokenCount: Math.ceil(chunk.length / 4),
        })
        .run();
    });

    // Sanity: heuristic extractor finds KOs on the fixture text
    const heuristic = extractRequirementsHeuristic(DEMO_SOLICITATION_TEXT);
    if (heuristic.length === 0) {
      console.warn("Core Eight warning: heuristic extracted 0 lines from fixture");
    }
  }

  console.log("Core Eight demo enrichment applied (seeded requirements + fixture doc)");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
