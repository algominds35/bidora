import { and, asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import {
  applicationEmployees,
  applicationPartners,
  applicationProjects,
  applicationSections,
  applications,
  employees,
  opportunities,
  orgOffices,
  orgs,
  projectEmployees,
  projects,
} from "@/lib/db/schema";
import {
  DEFAULT_CHECKLIST,
  SF330_SECTIONS,
  emptySectionContent,
  type ChecklistItem,
} from "./sf330";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function verificationFrom(
  hasRequired: boolean,
  sourceVerified: boolean,
): "verified" | "unverified" | "missing" {
  if (!hasRequired) return "missing";
  return sourceVerified ? "verified" : "unverified";
}

export type PopulateOptions = {
  applicationId: string;
  orgId: string;
  projectIds?: string[];
  employeeIds?: string[];
};

/**
 * Rebuild SF 330 sections from verified firm profile + selected library rows.
 * Never invents licenses, signatures, or project facts not present in the library.
 */
export function populateApplicationFromLibrary(opts: PopulateOptions) {
  const app = db
    .select()
    .from(applications)
    .where(
      and(
        eq(applications.id, opts.applicationId),
        eq(applications.orgId, opts.orgId),
      ),
    )
    .get();
  if (!app) throw new Error("Application not found");

  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  if (!org) throw new Error("Org not found");

  const opp = app.opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(eq(opportunities.id, app.opportunityId))
        .get()
    : null;

  const offices = db
    .select()
    .from(orgOffices)
    .where(eq(orgOffices.orgId, opts.orgId))
    .all();

  // Sync selected projects if provided
  if (opts.projectIds) {
    db.delete(applicationProjects)
      .where(eq(applicationProjects.applicationId, opts.applicationId))
      .run();
    opts.projectIds.forEach((projectId, i) => {
      db.insert(applicationProjects)
        .values({
          applicationId: opts.applicationId,
          projectId,
          sortOrder: i,
        })
        .run();
    });
  }

  if (opts.employeeIds) {
    db.delete(applicationEmployees)
      .where(eq(applicationEmployees.applicationId, opts.applicationId))
      .run();
    opts.employeeIds.forEach((employeeId, i) => {
      db.insert(applicationEmployees)
        .values({
          applicationId: opts.applicationId,
          employeeId,
          sortOrder: i,
        })
        .run();
    });
  }

  const selectedProjects = db
    .select({
      link: applicationProjects,
      project: projects,
    })
    .from(applicationProjects)
    .innerJoin(projects, eq(applicationProjects.projectId, projects.id))
    .where(eq(applicationProjects.applicationId, opts.applicationId))
    .orderBy(asc(applicationProjects.sortOrder))
    .all();

  const selectedEmployees = db
    .select({
      link: applicationEmployees,
      employee: employees,
    })
    .from(applicationEmployees)
    .innerJoin(employees, eq(applicationEmployees.employeeId, employees.id))
    .where(eq(applicationEmployees.applicationId, opts.applicationId))
    .orderBy(asc(applicationEmployees.sortOrder))
    .all();

  const partners = db
    .select()
    .from(applicationPartners)
    .where(eq(applicationPartners.applicationId, opts.applicationId))
    .all();

  const authorizedReps = parseJson<
    Array<{ fullName?: string; title?: string; email?: string; phone?: string }>
  >(org.authorizedReps, []);
  const primaryRep = authorizedReps[0];

  const projectPayloads = selectedProjects.map(({ project, link }) => {
    const verified = project.reviewStatus === "verified";
    return {
      projectId: project.id,
      name: project.name,
      ownerClient: project.ownerClient || null,
      location: [project.locationCity, project.locationState]
        .filter(Boolean)
        .join(", "),
      completionYear: project.completionYear,
      constructionCost: project.constructionCost,
      firmFee: project.firmFee,
      firmRole: project.firmRole,
      typology: project.typology,
      scopeSummary: link.narrativeOverride || project.scopeSummary,
      sf330ProfileCode: project.sf330ProfileCode,
      reviewStatus: project.reviewStatus,
      isSynthetic: project.isSynthetic,
      completenessScore: project.completenessScore,
      verificationStatus: verificationFrom(
        Boolean(project.name && project.ownerClient && project.completionYear),
        verified,
      ),
      missingFields: [
        !project.ownerClient && "owner_client",
        !project.completionYear && "completion_year",
        !project.scopeSummary && "scope_summary",
        !project.firmRole && "firm_role",
      ].filter(Boolean) as string[],
    };
  });

  const personnelPayloads = selectedEmployees.map(({ employee, link }) => {
    const verified = employee.reviewStatus === "verified";
    const licenses = parseJson<unknown[]>(employee.licenses, []);
    return {
      employeeId: employee.id,
      fullName: employee.fullName,
      title: link.roleOverride || employee.title,
      yearsExperience: employee.yearsExperience,
      yearsWithFirm: employee.yearsWithFirm,
      licenses,
      certifications: parseJson<unknown[]>(employee.certifications, []),
      disciplines: parseJson<string[]>(employee.disciplines, []),
      resumeSummary: employee.resumeSummary,
      education: employee.education,
      reviewStatus: employee.reviewStatus,
      isSynthetic: employee.isSynthetic,
      verificationStatus: verificationFrom(
        Boolean(employee.fullName && employee.title),
        verified,
      ),
      missingFields: [
        !employee.title && "title",
        !employee.yearsExperience && "years_experience",
        licenses.length === 0 && "licenses",
        !employee.resumeSummary && "resume_summary",
      ].filter(Boolean) as string[],
    };
  });

  // Section G matrix from project_employees links among selected sets
  const selectedProjectIds = new Set(selectedProjects.map((p) => p.project.id));
  const selectedEmployeeIds = new Set(
    selectedEmployees.map((e) => e.employee.id),
  );
  const matrix: Array<{
    employeeId: string;
    employeeName: string;
    projectId: string;
    projectName: string;
    roleOnProject: string | null;
  }> = [];
  for (const { project } of selectedProjects) {
    const links = db
      .select()
      .from(projectEmployees)
      .where(eq(projectEmployees.projectId, project.id))
      .all();
    for (const pe of links) {
      if (!selectedEmployeeIds.has(pe.employeeId)) continue;
      const emp = selectedEmployees.find(
        (e) => e.employee.id === pe.employeeId,
      );
      if (!emp) continue;
      matrix.push({
        employeeId: pe.employeeId,
        employeeName: emp.employee.fullName,
        projectId: project.id,
        projectName: project.name,
        roleOnProject: pe.roleOnProject,
      });
    }
  }
  void selectedProjectIds;

  const firmVerified =
    Boolean(org.uei) &&
    Boolean(org.samRegistrationStatus) &&
    org.samRegistrationStatus !== "unknown";

  const sectionContents: Record<
    string,
    { content: Record<string, unknown>; verificationStatus: string; source: string }
  > = {
    sf330_a: {
      source: "system",
      verificationStatus: opp
        ? verificationFrom(Boolean(opp.title && opp.agency), !opp.isSynthetic)
        : "missing",
      content: {
        ...emptySectionContent("sf330_a"),
        agency: opp?.agency || "",
        solicitationNumber: opp?.solicitationNumber || opp?.externalId || "",
        projectTitle: opp?.title || app.title,
        location: opp?.location || "",
        noticeType: opp?.noticeType || "",
        dueAt: opp?.dueAt || app.dueAt || "",
        isSyntheticOpportunity: opp?.isSynthetic ?? false,
      },
    },
    sf330_b: {
      source: primaryRep ? "verified_profile" : "system",
      verificationStatus: verificationFrom(
        Boolean(primaryRep?.fullName),
        firmVerified && Boolean(primaryRep?.fullName),
      ),
      content: {
        ...emptySectionContent("sf330_b"),
        contactName: primaryRep?.fullName || "",
        title: primaryRep?.title || "",
        email: primaryRep?.email || "",
        phone: primaryRep?.phone || "",
        office: offices.find((o) => o.isHq)?.name || offices[0]?.name || "",
      },
    },
    sf330_c: {
      source: "verified_profile",
      verificationStatus: verificationFrom(Boolean(org.name), firmVerified),
      content: {
        primeFirm: org.brandDisplayName || org.name,
        uei: org.uei || "",
        cageCode: org.cageCode || "",
        partners: partners.map((p) => ({
          id: p.id,
          partnerName: p.partnerName,
          role: p.role,
          disciplines: parseJson<string[]>(p.disciplines, []),
          contactName: p.contactName,
          notes: p.notes,
        })),
      },
    },
    sf330_d: {
      source: "library",
      verificationStatus:
        personnelPayloads.length > 0 ? "unverified" : "missing",
      content: {
        roles: personnelPayloads.map((p) => ({
          name: p.fullName,
          title: p.title,
          role: p.title,
        })),
        note: "Organizational chart draft from selected key personnel — confirm reporting lines before submit.",
      },
    },
    sf330_e: {
      source: "library",
      verificationStatus:
        personnelPayloads.length === 0
          ? "missing"
          : personnelPayloads.every((p) => p.verificationStatus === "verified")
            ? "verified"
            : personnelPayloads.some((p) => p.verificationStatus === "missing")
              ? "missing"
              : "unverified",
      content: { personnel: personnelPayloads },
    },
    sf330_f: {
      source: "library",
      verificationStatus:
        projectPayloads.length === 0
          ? "missing"
          : projectPayloads.every((p) => p.verificationStatus === "verified")
            ? "verified"
            : projectPayloads.some((p) => p.verificationStatus === "missing")
              ? "missing"
              : "unverified",
      content: { projects: projectPayloads },
    },
    sf330_g: {
      source: "library",
      verificationStatus: matrix.length > 0 ? "unverified" : "missing",
      content: {
        matrix,
        note:
          matrix.length === 0
            ? "No project–personnel links in library for the current selection. Add links on project records or leave blank — do not invent participation."
            : "Participation derived only from recorded project–employee links.",
      },
    },
    sf330_h: {
      source: "user",
      verificationStatus: "unverified",
      content: {
        ...emptySectionContent("sf330_h"),
        narrative: "",
      },
    },
    sf330_part2: {
      source: "verified_profile",
      verificationStatus: verificationFrom(
        Boolean(org.name && org.uei),
        firmVerified,
      ),
      content: {
        legalName: org.name,
        brandName: org.brandDisplayName || org.name,
        uei: org.uei || "",
        cageCode: org.cageCode || "",
        yearEstablished: org.yearEstablished,
        legalEntityType: org.legalEntityType || "",
        employeeCountBand: org.employeeCountBand || "",
        disciplines: parseJson<string[]>(org.disciplines, []),
        offices: offices.map((o) => ({
          name: o.name,
          city: o.city,
          state: o.state,
          isHq: o.isHq,
        })),
        samStatus: org.samRegistrationStatus || "",
        samExpiration: org.samExpiration || "",
        certifications: parseJson<Record<string, unknown>>(
          org.certifications,
          {},
        ),
        signature: {
          signed: false,
          signerName: "",
          signerTitle: "",
          signedAt: null,
          note: "Signature intentionally blank — Bidora never fabricates signatures or certifications.",
        },
      },
    },
  };

  // Upsert sections
  for (const [i, def] of SF330_SECTIONS.entries()) {
    const built = sectionContents[def.key] ?? {
      content: emptySectionContent(def.key),
      verificationStatus: "missing",
      source: "system",
    };
    const existing = db
      .select()
      .from(applicationSections)
      .where(
        and(
          eq(applicationSections.applicationId, opts.applicationId),
          eq(applicationSections.sectionKey, def.key),
        ),
      )
      .get();

    // Preserve human Section H narrative if already written
    let content = built.content;
    if (def.key === "sf330_h" && existing) {
      const prev = parseJson<Record<string, unknown>>(existing.content, {});
      if (typeof prev.narrative === "string" && prev.narrative.trim()) {
        content = { ...built.content, narrative: prev.narrative };
      }
    }

    if (existing) {
      db.update(applicationSections)
        .set({
          title: def.title,
          content: JSON.stringify(content),
          source: built.source,
          verificationStatus: built.verificationStatus,
          sortOrder: i,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(applicationSections.id, existing.id))
        .run();
    } else {
      db.insert(applicationSections)
        .values({
          id: nanoid(),
          applicationId: opts.applicationId,
          sectionKey: def.key,
          title: def.title,
          content: JSON.stringify(content),
          source: built.source,
          verificationStatus: built.verificationStatus,
          sortOrder: i,
        })
        .run();
    }
  }

  const checklist = mergeChecklist(
    parseJson<ChecklistItem[]>(app.checklist, DEFAULT_CHECKLIST),
    {
      select_projects: projectPayloads.length > 0,
      select_personnel: personnelPayloads.length > 0,
    },
  );

  db.update(applications)
    .set({
      checklist: JSON.stringify(checklist),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, opts.applicationId))
    .run();

  return {
    projectCount: projectPayloads.length,
    employeeCount: personnelPayloads.length,
    partnerCount: partners.length,
  };
}

function mergeChecklist(
  current: ChecklistItem[],
  flags: Record<string, boolean>,
): ChecklistItem[] {
  const base =
    current.length > 0
      ? current
      : DEFAULT_CHECKLIST.map((c) => ({ ...c }));
  return base.map((item) => {
    if (item.key in flags) {
      return { ...item, done: Boolean(flags[item.key]) };
    }
    return item;
  });
}
