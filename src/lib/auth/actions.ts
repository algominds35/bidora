"use server";

import { hashSync, compareSync } from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { z } from "zod";
import { OPPORTUNITY_STAGES, STAGE_LABELS } from "../constants";
import { db } from "../db";
import {
  auditLogs,
  orgMembers,
  orgOffices,
  orgs,
  pipelineStages,
  subscriptions,
  users,
} from "../db/schema";
import { slugify } from "../utils";
import { getAuthMode } from "./config";
import {
  clearSessionCookie,
  createSessionToken,
  loadMembershipSession,
  setSessionCookie,
} from "./session";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2).optional(),
});

export type AuthFormState = {
  error?: string;
  ok?: boolean;
};

export async function signUpLocal(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (getAuthMode() !== "local") {
    return {
      error:
        "Supabase Auth is configured. Use the Supabase sign-in flow instead of Local Dev Auth.",
    };
  }

  const parsed = credentialsSchema.safeParse({
    email: String(formData.get("email") || "").trim().toLowerCase(),
    password: String(formData.get("password") || ""),
    fullName: String(formData.get("fullName") || "").trim(),
  });

  if (!parsed.success) {
    return { error: "Enter a valid email, name, and password (8+ characters)." };
  }

  const { email, password, fullName } = parsed.data;
  if (!fullName) return { error: "Full name is required." };

  const existing = db.select().from(users).where(eq(users.email, email)).get();
  if (existing) return { error: "An account with that email already exists." };

  const userId = nanoid();
  db.insert(users)
    .values({
      id: userId,
      email,
      fullName,
      passwordHash: hashSync(password, 10),
      authProvider: "local",
    })
    .run();

  // New users without an org go to onboarding after a bare session cookie
  // We create a temporary session without org — handled via onboarding gate.
  // For simplicity, create a placeholder session by requiring org creation next.
  const orgName = String(formData.get("orgName") || "").trim();
  if (orgName) {
    await createOrgForUser(userId, orgName);
  }

  const session = await loadMembershipSession(userId);
  if (!session) {
    // User created but no org yet — store a minimal cookie via onboarding helper
    const pendingToken = await createSessionToken({
      userId,
      email,
      fullName,
      orgId: "",
      orgSlug: "",
      orgName: "",
      memberId: "",
      role: "owner",
      isDemo: false,
    });
    await setSessionCookie(pendingToken);
    redirect("/onboarding");
  }

  const token = await createSessionToken(session);
  await setSessionCookie(token);
  redirect(session.orgId && !session.isDemo ? "/overview" : "/overview");
}

export async function signInLocal(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (getAuthMode() !== "local") {
    return {
      error:
        "Supabase Auth is configured. Use the Supabase sign-in flow instead of Local Dev Auth.",
    };
  }

  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  const user = db.select().from(users).where(eq(users.email, email)).get();
  if (!user?.passwordHash || !compareSync(password, user.passwordHash)) {
    return { error: "Invalid email or password." };
  }

  const session = await loadMembershipSession(user.id);
  if (!session) {
    const pendingToken = await createSessionToken({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      orgId: "",
      orgSlug: "",
      orgName: "",
      memberId: "",
      role: "owner",
      isDemo: false,
    });
    await setSessionCookie(pendingToken);
    redirect("/onboarding");
  }

  const token = await createSessionToken(session);
  await setSessionCookie(token);
  redirect("/overview");
}

export async function signOut() {
  await clearSessionCookie();
  redirect("/");
}

export async function enterDemoWorkspace() {
  // Importing db runs serverless bootstrap; re-check after a cold /tmp wipe.
  let demoUser = db
    .select()
    .from(users)
    .where(eq(users.email, "demo@bidora.local"))
    .get();
  if (!demoUser) {
    const { ensureDemoReady } = await import("@/lib/db");
    ensureDemoReady();
    demoUser = db
      .select()
      .from(users)
      .where(eq(users.email, "demo@bidora.local"))
      .get();
  }
  if (!demoUser) {
    throw new Error("Demo workspace not seeded. Run pnpm db:setup.");
  }
  const session = await loadMembershipSession(demoUser.id);
  if (!session) {
    throw new Error("Demo membership missing.");
  }
  const token = await createSessionToken(session);
  await setSessionCookie(token);
  redirect("/overview");
}

async function createOrgForUser(userId: string, orgName: string) {
  const base = slugify(orgName) || "firm";
  let slug = base;
  let i = 1;
  while (db.select().from(orgs).where(eq(orgs.slug, slug)).get()) {
    slug = `${base}-${i++}`;
  }

  const orgId = nanoid();
  db.insert(orgs)
    .values({
      id: orgId,
      name: orgName,
      slug,
      brandDisplayName: orgName,
      planStatus: "trialing",
      isDemo: false,
      disciplines: JSON.stringify([]),
      certifications: JSON.stringify({}),
      primaryNaics: JSON.stringify([]),
    })
    .run();

  const officeId = nanoid();
  db.insert(orgOffices)
    .values({
      id: officeId,
      orgId,
      name: "Headquarters",
      country: "US",
      isHq: true,
    })
    .run();

  db.insert(orgMembers)
    .values({
      id: nanoid(),
      orgId,
      userId,
      role: "owner",
      officeId,
      status: "active",
    })
    .run();

  db.insert(subscriptions)
    .values({
      orgId,
      status: "trialing",
      seatQuantity: 5,
      currentPeriodEnd: new Date(
        Date.now() + 14 * 24 * 60 * 60 * 1000,
      ).toISOString(),
    })
    .run();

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

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId,
      actorUserId: userId,
      action: "org.created",
      entityType: "org",
      entityId: orgId,
      meta: JSON.stringify({ name: orgName }),
    })
    .run();

  return orgId;
}

export async function completeOnboarding(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { getSession } = await import("./session");
  const session = await getSession();
  if (!session?.userId) return { error: "Sign in required." };

  const orgName = String(formData.get("orgName") || "").trim();
  const uei = String(formData.get("uei") || "").trim() || null;
  const city = String(formData.get("city") || "").trim() || null;
  const state = String(formData.get("state") || "").trim() || null;
  const disciplinesRaw = String(formData.get("disciplines") || "");
  const disciplines = disciplinesRaw
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);

  if (!orgName) return { error: "Firm name is required." };

  let orgId = session.orgId;
  if (!orgId) {
    orgId = await createOrgForUser(session.userId, orgName);
  }

  db.update(orgs)
    .set({
      name: orgName,
      brandDisplayName: orgName,
      uei,
      disciplines: JSON.stringify(disciplines),
      onboardingCompletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(orgs.id, orgId))
    .run();

  const hq = db
    .select()
    .from(orgOffices)
    .where(eq(orgOffices.orgId, orgId))
    .all()
    .find((o) => o.isHq);

  if (hq) {
    db.update(orgOffices)
      .set({ city, state })
      .where(eq(orgOffices.id, hq.id))
      .run();
  }

  db.insert(auditLogs)
    .values({
      id: nanoid(),
      orgId,
      actorUserId: session.userId,
      action: "onboarding.completed",
      entityType: "org",
      entityId: orgId,
      meta: JSON.stringify({ uei, disciplines }),
    })
    .run();

  const refreshed = await loadMembershipSession(session.userId, orgId);
  if (!refreshed) return { error: "Could not refresh session." };
  const token = await createSessionToken(refreshed);
  await setSessionCookie(token);
  redirect("/overview");
}
