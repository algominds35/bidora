import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { applicationVersions, applications } from "@/lib/db/schema";
import { resolveExportAbsolutePath } from "@/lib/applications/export";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ versionId: string }> },
) {
  const session = await getSession();
  if (!session?.orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { versionId } = await context.params;
  const version = db
    .select()
    .from(applicationVersions)
    .where(eq(applicationVersions.id, versionId))
    .get();
  if (!version?.exportStorageKey) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const app = db
    .select()
    .from(applications)
    .where(eq(applications.id, version.applicationId))
    .get();
  if (!app || app.orgId !== session.orgId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const abs = resolveExportAbsolutePath(version.exportStorageKey);
  if (!abs) {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const bytes = fs.readFileSync(abs);
  const filename = path.basename(abs);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
