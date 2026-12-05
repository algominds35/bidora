"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { getSession } from "@/lib/auth/session";
import { scoreProjectCompleteness } from "@/lib/library/completeness";
import { db } from "@/lib/db";
import {
  employees,
  onboardingProgress,
  opportunities,
  orgs,
  projects,
  searchProfiles,
} from "@/lib/db/schema";

async function requireSession() {
  const session = await getSession();
  if (!session?.orgId) throw new Error("UNAUTHORIZED");
  return session;
}

export async function wizardSaveFirm(formData: FormData): Promise<void> {
  const session = await requireSession();
  const uei = String(formData.get("uei") || "").trim() || null;
  const cage = String(formData.get("cageCode") || "").trim() || null;
  const disciplines = String(formData.get("disciplines") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  db.update(orgs)
    .set({
      uei,
      cageCode: cage,
      disciplines: JSON.stringify(disciplines),
      samRegistrationStatus:
        String(formData.get("samStatus") || "") || "unknown",
      updatedAt: new Date().toISOString(),
    })
    .where(eq(orgs.id, session.orgId!))
    .run();

  db.update(onboardingProgress)
    .set({
      stepFirm: true,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(onboardingProgress.orgId, session.orgId!))
    .run();

  revalidatePath("/onboarding/wizard");
  redirect("/onboarding/wizard?step=search");
}

export async function wizardSaveSearchProfile(formData: FormData): Promise<void> {
  const session = await requireSession();
  const name = String(formData.get("name") || "Default A/E search").trim();
  const keywords = String(formData.get("keywords") || "").trim();
  const states = String(formData.get("states") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  db.insert(searchProfiles)
    .values({
      id: nanoid(),
      orgId: session.orgId!,
      name,
      keywords,
      states: JSON.stringify(states),
      disciplines: db.select().from(orgs).where(eq(orgs.id, session.orgId!)).get()
        ?.disciplines,
      isActive: true,
      createdBy: session.userId,
    })
    .run();

  db.update(onboardingProgress)
    .set({
      stepSearchProfile: true,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(onboardingProgress.orgId, session.orgId!))
    .run();

  revalidatePath("/onboarding/wizard");
  redirect("/onboarding/wizard?step=import");
}

export async function wizardSeedSampleLibrary(formData: FormData): Promise<void> {
  void formData;
  const session = await requireSession();
  const orgId = session.orgId!;

  const existingProjects = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, orgId))
    .all();
  if (existingProjects.length === 0) {
    const projectId = nanoid();
    const draft = {
      name: "Sample Municipal Civic Center (Onboarding)",
      ownerClient: "Sample City Agency",
      locationCity: "Denver",
      locationState: "CO",
      completionYear: 2022,
      firmRole: "Architect of Record",
      typology: "civic",
      scopeSummary:
        "Onboarding sample — replace with real past performance. Marked for review.",
      disciplines: JSON.stringify(["architecture"]),
      reviewStatus: "needs_review",
      importSource: "onboarding_wizard",
      isSynthetic: true,
    };
    const completeness = scoreProjectCompleteness({
      name: draft.name,
      ownerClient: draft.ownerClient,
      locationCity: draft.locationCity,
      locationState: draft.locationState,
      completionYear: draft.completionYear,
      firmRole: draft.firmRole,
      typology: draft.typology,
      scopeSummary: draft.scopeSummary,
      disciplines: draft.disciplines,
    });
    db.insert(projects)
      .values({
        id: projectId,
        orgId,
        ...draft,
        completenessScore: completeness.score,
      })
      .run();
  }

  const existingPeople = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, orgId))
    .all();
  if (existingPeople.length === 0) {
    db.insert(employees)
      .values({
        id: nanoid(),
        orgId,
        fullName: "Sample Principal",
        title: "Principal Architect",
        yearsExperience: 15,
        yearsWithFirm: 5,
        licenses: JSON.stringify([]),
        disciplines: JSON.stringify(["architecture"]),
        resumeSummary:
          "Onboarding sample resume stub — add real licenses before pursuit use.",
        reviewStatus: "needs_review",
        importSource: "onboarding_wizard",
        isSynthetic: true,
        isActive: true,
      })
      .run();
  }

  db.update(onboardingProgress)
    .set({
      stepImport: true,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(onboardingProgress.orgId, orgId))
    .run();

  revalidatePath("/onboarding/wizard");
  redirect("/onboarding/wizard?step=gaps");
}

export async function wizardAcknowledgeGaps(formData: FormData): Promise<void> {
  void formData;
  const session = await requireSession();
  db.update(onboardingProgress)
    .set({
      stepGaps: true,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(onboardingProgress.orgId, session.orgId!))
    .run();
  revalidatePath("/onboarding/wizard");
  redirect("/onboarding/wizard?step=opportunities");
}

export async function wizardFinishOpportunities(
  formData: FormData,
): Promise<void> {
  void formData;
  const session = await requireSession();
  const orgId = session.orgId!;
  const oppCount = db
    .select()
    .from(opportunities)
    .where(eq(opportunities.orgId, orgId))
    .all().length;

  if (oppCount === 0) {
    db.insert(opportunities)
      .values({
        id: nanoid(),
        orgId,
        sourceId: "manual",
        externalId: `ONBOARD-${nanoid(6)}`,
        title: "Sample invited RFP — Civic Annex A/E (Onboarding)",
        agency: "Sample Agency",
        location: "CO",
        stage: "new",
        summary:
          "[ONBOARDING SAMPLE] Replace with real opportunities from Discover or manual entry.",
        noticeType: "Invited RFP",
        isSynthetic: true,
        savedAt: new Date().toISOString(),
      })
      .run();
  }

  db.update(onboardingProgress)
    .set({
      stepOpportunities: true,
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(onboardingProgress.orgId, orgId))
    .run();

  db.update(orgs)
    .set({
      onboardingCompletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(orgs.id, orgId)))
    .run();

  revalidatePath("/overview");
  redirect("/overview");
}
