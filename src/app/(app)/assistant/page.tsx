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
import {
  listDemoIntelligenceOpportunities,
  listPipelineOpportunitiesDurable,
} from "@/lib/queries/opportunities";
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

  // Hosted demo: re-seed this instance's SQLite before listing so Open can
  // resolve Behavioral Health and other DEMO-SAM rows on a cold /tmp DB.
  if (session.isDemo) {
    const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
    ensureDemoReady();
    reconcileDbSession(session);
  }

  const {
    neonOpportunitiesEnabled,
    sqliteOpportunityIdForPipelineRow,
    resolveSqliteOpportunityId,
  } = await import("@/lib/db/neon-opportunities");

  let opps: { id: string; title: string }[];

  if (session.isDemo) {
    opps = listDemoIntelligenceOpportunities(session.orgId)
      .slice(0, 60)
      .map((o) => ({ id: o.id, title: o.title }));
  } else {
    const pipeline = await listPipelineOpportunitiesDurable(session.orgId);
    opps = pipeline.slice(0, 60).map((o) => ({
      id: sqliteOpportunityIdForPipelineRow(session.orgId, o),
      title: o.title,
    }));

    // Dedupe after Neon→SQLite remaps collapse to the same seed row.
    {
      const seen = new Set<string>();
      opps = opps.filter((o) => {
        if (seen.has(o.id)) return false;
        seen.add(o.id);
        return true;
      });
    }

    if (opps.length === 0 && neonOpportunitiesEnabled()) {
      try {
        const { listNeonOpportunitiesPageForOrg } =
          await import("@/lib/db/neon-opportunities");
        const page = await listNeonOpportunitiesPageForOrg(session.orgId, {
          limit: 40,
          offset: 0,
          source: "live",
        });
        opps = page.rows.map((r) => ({
          id: sqliteOpportunityIdForPipelineRow(session.orgId, r),
          title: r.title,
        }));
        const seen = new Set<string>();
        opps = opps.filter((o) => {
          if (seen.has(o.id)) return false;
          seen.add(o.id);
          return true;
        });
      } catch {
        /* keep empty */
      }
    }
  }

  let scopedId = opportunityId || opps[0]?.id || null;
  let openError: string | null = null;

  if (scopedId) {
    const resolved = await resolveSqliteOpportunityId(
      session.orgId,
      scopedId,
    ).catch(() => null);

    if (resolved) {
      if (opportunityId && resolved !== opportunityId) {
        redirect(
          `/assistant?opportunityId=${encodeURIComponent(resolved)}&view=${encodeURIComponent(tab)}`,
        );
      }
      scopedId = resolved;
      await ensureOpportunityIntelligence(scopedId).catch(() => null);
    } else if (opportunityId) {
      openError =
        "Could not load that opportunity for analysis. Pick another pursuit or re-save it from Pipeline.";
      scopedId = null;
    }
  }

  const snapshot = scopedId
    ? getBidoraIntelligenceSnapshot(session.orgId, scopedId)
    : null;

  if (scopedId && !snapshot && opportunityId) {
    openError =
      openError ||
      "That opportunity is not available for analysis on this workspace yet.";
  }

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
        {openError ? (
          <p
            role="alert"
            className="rounded-md border border-[#f0d9d5] bg-[#fff8f7] px-3 py-2 text-[13px] text-[#8b3a2f]"
          >
            {openError}
          </p>
        ) : null}
        {opps.length > 0 ? (
          <form method="get" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="view" value="analysis" />
            <select
              name="opportunityId"
              required
              className="max-w-xl flex-1 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-1.5 text-[13px]"
              defaultValue={opportunityId && !openError ? opportunityId : ""}
            >
              <option value="" disabled>
                Choose…
              </option>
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
