import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq, and } from "drizzle-orm";
import { SESSION_COOKIE } from "../constants";
import { db } from "../db";
import { orgMembers, orgs, users } from "../db/schema";
import { getAuthSecret } from "./config";
import type { Role } from "../constants";

export type SessionPayload = {
  userId: string;
  email: string;
  fullName: string;
  orgId: string;
  orgSlug: string;
  orgName: string;
  memberId: string;
  role: Role;
  isDemo: boolean;
};

const encoder = new TextEncoder();

export async function createSessionToken(
  payload: SessionPayload,
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(encoder.encode(getAuthSecret()));
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(getAuthSecret()));
    if (
      typeof payload.userId !== "string" ||
      typeof payload.orgId !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" ||
      process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

/** Rebuild session claims from DB (membership still valid). */
export async function loadMembershipSession(
  userId: string,
  orgId?: string,
): Promise<SessionPayload | null> {
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) return null;

  const memberships = db
    .select({
      memberId: orgMembers.id,
      role: orgMembers.role,
      status: orgMembers.status,
      orgId: orgs.id,
      orgSlug: orgs.slug,
      orgName: orgs.name,
      isDemo: orgs.isDemo,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgs.id, orgMembers.orgId))
    .where(
      orgId
        ? and(eq(orgMembers.userId, userId), eq(orgMembers.orgId, orgId))
        : eq(orgMembers.userId, userId),
    )
    .all()
    .filter((m) => m.status === "active");

  const membership = memberships[0];
  if (!membership) return null;

  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    orgId: membership.orgId,
    orgSlug: membership.orgSlug,
    orgName: membership.orgName,
    memberId: membership.memberId,
    role: membership.role as Role,
    isDemo: Boolean(membership.isDemo),
  };
}
