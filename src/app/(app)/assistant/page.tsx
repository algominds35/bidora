import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { listThreadMessages } from "@/lib/assistant/service";
import {
  IntelligenceWorkspace,
  type IntelligenceTab,
} from "@/components/intelligence/intelligence-workspace";
import { getBidoraIntelligenceSnapshot } from "@/lib/analysis/intelligence-snapshot";
import { ensureOpportunityIntelligence } from "@/lib/analysis/intelligence-actions";
import { listPipelineOpportunitiesDurable } from "@/lib/queries/opportunities";
import { Skeleton } from "@/components/ui/skeleton";

const TABS: IntelligenceTab[] = [
  "analysis",
  "requirements",
  "projects",
  "personnel",
  "documents",
  "sf330",
  "chat",
];

function parseTab(raw: string | undefined): IntelligenceTab {
  if (raw && (TABS as string[]).includes(raw)) return raw as IntelligenceTab;
  if (raw === "chat") return "chat";
  return "analysis";
}

async function IntelligenceBody({
  opportunityId,
  threadId,
  tab,
}: {
  opportunityId: string | null;
  threadId: string | null;
  tab: IntelligenceTab;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const pipeline = await listPipelineOpportunitiesDurable(session.orgId);
  let opps = pipeline.slice(0, 60).map((o) => ({
    id: o.id,
    title: o.title,
  }));

  if (opps.length === 0) {
    const { neonOpportunitiesEnabled, listNeonOpportunitiesPageForOrg } =
      await import("@/lib/db/neon-opportunities");
    if (neonOpportunitiesEnabled()) {
      try {
        const page = await listNeonOpportunitiesPageForOrg(session.orgId, {
          limit: 40,
          offset: 0,
          source: "live",
        });
        opps = page.rows.map((r) => ({ id: r.id, title: r.title }));
      } catch {
        /* keep empty */
      }
    }
  }

  const scopedId = opportunityId || opps[0]?.id || null;

  if (scopedId) {
    const { mirrorNeonOpportunityToSqlite, neonOpportunitiesEnabled } =
      await import("@/lib/db/neon-opportunities");
    if (neonOpportunitiesEnabled()) {
      await mirrorNeonOpportunityToSqlite(session.orgId, scopedId).catch(
        () => false,
      );
    }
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

  if (!snapshot) {
    return (
      <div className="animate-fade-up space-y-4">
        <div>
          <p className="text-[12px] text-[#8a918c]">Bidora Intelligence</p>
          <h1 className="mt-1 text-[1.45rem] font-semibold tracking-tight text-[#0f1410]">
            Select an opportunity to analyze
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] text-[#6b7280]">
            Bidora Intelligence connects solicitation requirements to your
            firm&apos;s verified projects, personnel, and qualifications — not a
            generic chatbot.
          </p>
        </div>
        {opps.length > 0 ? (
          <form method="get" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="view" value="analysis" />
            <select
              name="opportunityId"
              className="max-w-xl flex-1 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-[13px]"
              defaultValue=""
            >
              <option value="">Choose…</option>
              {opps.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title.slice(0, 100)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-md bg-[#12382d] px-3 py-1.5 text-[12px] font-medium text-white"
            >
              Open
            </button>
          </form>
        ) : (
          <div className="rounded-xl border border-[#e5e7eb] bg-white px-4 py-8 text-center text-[13px] text-[#6b7280]">
            No saved pursuits yet. Open Discover, save an active A&amp;E notice,
            then return here.
            <div className="mt-3">
              <Link
                href="/opportunities/discover"
                className="text-[#12382d] underline"
              >
                Open Discover
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <IntelligenceWorkspace
      snapshot={snapshot}
      tab={tab}
      opportunities={opps}
      threadId={threadId}
      messages={messages}
      orgName={session.orgName || "Workspace"}
      isDemo={Boolean(session.isDemo)}
    />
  );
}

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{
    opportunityId?: string;
    threadId?: string;
    view?: string;
  }>;
}) {
  const sp = await searchParams;
  const tab = parseTab(sp.view);
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <IntelligenceBody
        opportunityId={sp.opportunityId || null}
        threadId={sp.threadId || null}
        tab={tab}
      />
    </Suspense>
  );
}
