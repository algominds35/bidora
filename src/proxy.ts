import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/constants";

const encoder = new TextEncoder();

function getSecret() {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) {
    return "bidora-local-dev-secret-change-me-32c";
  }
  return secret;
}

const protectedPrefixes = [
  "/overview",
  "/opportunities",
  "/projects",
  "/people",
  "/packages",
  "/settings",
  "/onboarding",
  "/assistant",
  "/intelligence",
  "/notifications",
];

// matcher below covers nested opportunity routes

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = protectedPrefixes.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (!needsAuth) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  try {
    const { payload } = await jwtVerify(token, encoder.encode(getSecret()));
    const hasOrg = typeof payload.orgId === "string" && payload.orgId.length > 0;
    if (!hasOrg && pathname !== "/onboarding") {
      const url = request.nextUrl.clone();
      url.pathname = "/onboarding";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  } catch {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: [
    "/overview",
    "/overview/:path*",
    "/opportunities",
    "/opportunities/:path*",
    "/projects",
    "/projects/:path*",
    "/people",
    "/people/:path*",
    "/packages",
    "/packages/:path*",
    "/settings",
    "/settings/:path*",
    "/onboarding",
    "/onboarding/:path*",
    "/assistant",
    "/assistant/:path*",
    "/intelligence",
    "/intelligence/:path*",
    "/notifications",
    "/notifications/:path*",
  ],
};
