import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { resolveExportAbsolutePath } from "@/lib/applications/export";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = req.nextUrl.searchParams.get("key");
  if (!key || !key.startsWith("exports/")) {
    return NextResponse.json({ error: "Invalid key" }, { status: 400 });
  }

  const abs = resolveExportAbsolutePath(key);
  if (!abs) {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const bytes = fs.readFileSync(abs);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${path.basename(abs)}"`,
    },
  });
}
