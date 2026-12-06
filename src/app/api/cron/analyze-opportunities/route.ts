import { NextResponse } from "next/server";
import { drainOpportunityAnalyzeQueue } from "@/lib/opportunities/opportunity-analyze";

export const runtime = "nodejs";
export const maxDuration = 120;

function authorizeCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    if (process.env.VERCEL !== "1") return true;
    const auth = req.headers.get("authorization") || "";
    return auth.startsWith("Bearer ");
  }
  const auth = req.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

/** Drain queued opportunity_analyze jobs (heuristic + budgeted OpenAI). */
export async function GET(req: Request) {
  if (!authorizeCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await drainOpportunityAnalyzeQueue(40);
  return NextResponse.json({ ok: true, ...result });
}
