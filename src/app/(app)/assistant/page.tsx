import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { aiConfigured } from "@/lib/auth/config";
import { listThreadMessages } from "@/lib/assistant/service";
import { AssistantChat } from "@/components/assistant/chat-form";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { opportunities } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

async function AssistantBody({
  opportunityId,
  threadId,
}: {
  opportunityId: string | null;
  threadId: string | null;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const opp = opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(
          and(
            eq(opportunities.id, opportunityId),
            eq(opportunities.orgId, session.orgId),
          ),
        )
        .get()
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

  const opps = db
    .select({ id: opportunities.id, title: opportunities.title })
    .from(opportunities)
    .where(eq(opportunities.orgId, session.orgId))
    .all()
    .slice(0, 40);

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Industry assistant
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Contextual to your org and selected solicitation. Citations only —
          never auto-modifies verified library data.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {aiConfigured() ? (
            <Badge variant="mint">AI keys present</Badge>
          ) : (
            <Badge variant="warn">
              No AI key — retrieval answers with citations
            </Badge>
          )}
          {opp ? (
            <Badge variant="outline">Scoped: {opp.title.slice(0, 48)}</Badge>
          ) : (
            <Badge variant="outline">Firm context only</Badge>
          )}
        </div>
      </div>

      <AssistantChat
        opportunityId={opportunityId}
        threadId={threadId}
        opportunities={opps}
        initialMessages={messages}
      />
    </div>
  );
}

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ opportunityId?: string; threadId?: string }>;
}) {
  const sp = await searchParams;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <AssistantBody
        opportunityId={sp.opportunityId || null}
        threadId={sp.threadId || null}
      />
    </Suspense>
  );
}
