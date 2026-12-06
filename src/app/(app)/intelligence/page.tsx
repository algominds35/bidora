import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { aiConfigured } from "@/lib/auth/config";
import { listThreadMessages } from "@/lib/assistant/service";
import { AssistantChat } from "@/components/assistant/chat-form";
import { IntelligenceAnalysisPanel } from "@/components/intelligence/analysis-panel";
import { getBidoraIntelligenceSnapshot } from "@/lib/analysis/intelligence-snapshot";
import { ensureOpportunityIntelligence } from "@/lib/analysis/intelligence-actions";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";

async function IntelligenceBody({
  opportunityId,
  threadId,
  view,
}: {
  opportunityId: string | null;
  threadId: string | null;
  view: "analysis" | "chat";
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const opps = db
    .select({
      id: opportunities.id,
      title: opportunities.title,
      stage: opportunities.stage,
      savedAt: opportunities.savedAt,
    })
    .from(opportunities)
    .where(eq(opportunities.orgId, session.orgId))
    .orderBy(desc(opportunities.updatedAt))
    .all()
    .filter((o) => o.stage !== "new" || o.savedAt)
    .slice(0, 60);

  const scopedId =
    opportunityId ||
    opps[0]?.id ||
    db
      .select({ id: opportunities.id })
      .from(opportunities)
      .where(eq(opportunities.orgId, session.orgId))
      .orderBy(desc(opportunities.updatedAt))
      .all()[0]?.id ||
    null;

  if (scopedId) {
    // Proactive refresh — no chat prompt required.
    await ensureOpportunityIntelligence(scopedId).catch(() => null);
  }

  const snapshot = scopedId
    ? getBidoraIntelligenceSnapshot(session.orgId, scopedId)
    : null;

  const messages = threadId
    ? listThreadMessages(session.orgId, threadId).map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        citations: m.citations,
        model: m.model,
      }))
    : [];

  const chatOpps = db
    .select({ id: opportunities.id, title: opportunities.title })
    .from(opportunities)
    .where(eq(opportunities.orgId, session.orgId))
    .all()
    .slice(0, 40);

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h1 className="text-[1.35rem] font-semibold tracking-tight text-[var(--charcoal)]">
          Bidora Intelligence
        </h1>
        <p className="mt-1 max-w-3xl text-[13px] text-[var(--muted)]">
          Central engine for opportunity discovery signals, solicitation
          analysis, qualification matching, reference selection, SF 330
          preparation, and compliance review. Chat is secondary.
          {session.isDemo ? " · Demo data" : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {aiConfigured() ? (
            <Badge variant="mint">OpenAI connected</Badge>
          ) : (
            <Badge variant="warn">No AI key — verified engines only</Badge>
          )}
          <Badge variant="outline">No fabricated scores</Badge>
          {snapshot ? (
            <Badge variant="outline">
              Scoped: {snapshot.opportunity.title.slice(0, 48)}
            </Badge>
          ) : (
            <Badge variant="outline">Select an opportunity</Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2" method="get">
          <label className="text-[12px] text-[var(--muted)]" htmlFor="opp">
            Opportunity
          </label>
          <select
            id="opp"
            name="opportunityId"
            defaultValue={scopedId || ""}
            className="max-w-md rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-[13px]"
          >
            <option value="">Choose…</option>
            {opps.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title.slice(0, 80)}
              </option>
            ))}
          </select>
          <input type="hidden" name="view" value={view} />
          <button
            type="submit"
            className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[12px] text-white"
          >
            Open
          </button>
        </form>
        <div className="flex gap-1 rounded-md border border-[var(--border)] p-0.5">
          <Link
            href={
              scopedId
                ? `/intelligence?opportunityId=${scopedId}&view=analysis`
                : "/intelligence?view=analysis"
            }
            className={`rounded px-2.5 py-1 text-[12px] ${
              view === "analysis"
                ? "bg-[var(--forest)] text-white"
                : "text-[var(--charcoal)] hover:bg-[var(--cloud)]"
            }`}
          >
            Analysis
          </Link>
          <Link
            href={
              scopedId
                ? `/intelligence?opportunityId=${scopedId}&view=chat`
                : "/intelligence?view=chat"
            }
            className={`rounded px-2.5 py-1 text-[12px] ${
              view === "chat"
                ? "bg-[var(--forest)] text-white"
                : "text-[var(--charcoal)] hover:bg-[var(--cloud)]"
            }`}
          >
            Chat
          </Link>
        </div>
      </div>

      {view === "chat" ? (
        <div className="space-y-3">
          <p className="text-[12px] text-[var(--muted)]">
            Conversational assistant — secondary to structured Bidora
            Intelligence analysis.
          </p>
          <AssistantChat
            opportunityId={scopedId}
            threadId={threadId}
            opportunities={chatOpps}
            initialMessages={messages}
          />
        </div>
      ) : snapshot ? (
        <IntelligenceAnalysisPanel snapshot={snapshot} showChatLink />
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center text-[13px] text-[var(--muted)]">
          Save an opportunity from Discover, then open Bidora Intelligence to
          run structured analysis automatically.
          <div className="mt-3">
            <Link
              href="/opportunities/discover"
              className="text-[var(--forest)] underline"
            >
              Open Discover
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default async function IntelligencePage({
  searchParams,
}: {
  searchParams: Promise<{
    opportunityId?: string;
    threadId?: string;
    view?: string;
  }>;
}) {
  const sp = await searchParams;
  const view = sp.view === "chat" ? "chat" : "analysis";
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <IntelligenceBody
        opportunityId={sp.opportunityId || null}
        threadId={sp.threadId || null}
        view={view}
      />
    </Suspense>
  );
}
