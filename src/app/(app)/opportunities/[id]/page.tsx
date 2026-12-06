import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import {
  getOpportunity,
  listOpportunityDocuments,
  listOpportunityEvents,
  listOpportunityJobs,
  listOpportunityRequirements,
} from "@/lib/queries/opportunities";
import { STAGE_LABELS, OPPORTUNITY_STAGES, type OpportunityStage } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { aiConfigured } from "@/lib/auth/config";
import { OpportunityActions } from "@/components/opportunities/opportunity-actions";
import { DocumentUploadForm } from "@/components/opportunities/document-upload-form";
import { MatchPanel } from "@/components/library/match-panel";
import { EligibilityPanel } from "@/components/library/eligibility-panel";
import { PursuitBriefPanel } from "@/components/opportunities/pursuit-brief-panel";
import { createApplicationFromOpportunity } from "@/lib/applications/actions";
import { getOpportunityPursuitBrief } from "@/lib/analysis/opportunity-brief";
import { getBidoraIntelligenceSnapshot } from "@/lib/analysis/intelligence-snapshot";
import { ensureOpportunityIntelligence } from "@/lib/analysis/intelligence-actions";
import { IntelligenceAnalysisPanel } from "@/components/intelligence/analysis-panel";
import { Button } from "@/components/ui/button";
import { CollabPanel } from "@/components/opportunities/collab-panel";
import { db } from "@/lib/db";
import {
  auditLogs,
  opportunityComments,
  opportunityTasks,
  orgMembers,
  users,
} from "@/lib/db/schema";
import { and, desc, eq } from "drizzle-orm";

async function DetailBody({
  id,
  tab,
}: {
  id: string;
  tab: string;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const opp = getOpportunity(session.orgId, id);
  if (!opp) notFound();

  const docs = listOpportunityDocuments(session.orgId, id);
  const reqs = listOpportunityRequirements(session.orgId, id);
  const events = listOpportunityEvents(session.orgId, id);
  const jobRows = listOpportunityJobs(session.orgId, id);

  const brief = getOpportunityPursuitBrief(session.orgId, id);

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "assistant", label: "Intelligence" },
    { key: "brief", label: "Brief" },
    { key: "documents", label: "Documents" },
    { key: "requirements", label: "Requirements" },
    { key: "matching", label: "Matching" },
    { key: "eligibility", label: "Go/No-Go" },
    { key: "collab", label: "Collaborate" },
    { key: "events", label: "Updates" },
    { key: "jobs", label: "Jobs" },
  ] as const;

  const active = tabs.some((t) => t.key === tab) ? tab : "overview";

  let intelligenceSnapshot = null as ReturnType<
    typeof getBidoraIntelligenceSnapshot
  >;
  if (active === "assistant") {
    const { mirrorNeonOpportunityToSqlite, neonOpportunitiesEnabled } =
      await import("@/lib/db/neon-opportunities");
    if (neonOpportunitiesEnabled()) {
      await mirrorNeonOpportunityToSqlite(session.orgId, id).catch(() => false);
    }
    await ensureOpportunityIntelligence(id).catch(() => null);
    intelligenceSnapshot = getBidoraIntelligenceSnapshot(session.orgId, id);
  }

  const members = db
    .select({
      id: orgMembers.id,
      fullName: users.fullName,
      email: users.email,
      userId: users.id,
    })
    .from(orgMembers)
    .innerJoin(users, eq(users.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, session.orgId))
    .all();

  const tasks = db
    .select()
    .from(opportunityTasks)
    .where(
      and(
        eq(opportunityTasks.orgId, session.orgId),
        eq(opportunityTasks.opportunityId, id),
      ),
    )
    .all();

  const commentRows = db
    .select({
      comment: opportunityComments,
      authorName: users.fullName,
    })
    .from(opportunityComments)
    .innerJoin(users, eq(users.id, opportunityComments.authorUserId))
    .where(
      and(
        eq(opportunityComments.orgId, session.orgId),
        eq(opportunityComments.opportunityId, id),
      ),
    )
    .orderBy(desc(opportunityComments.createdAt))
    .all();

  const activityRows = db
    .select({
      log: auditLogs,
      actorName: users.fullName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(eq(auditLogs.orgId, session.orgId), eq(auditLogs.entityId, id)),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(30)
    .all();

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            href="/opportunities"
            className="text-xs text-[var(--charcoal)]/55 hover:text-[var(--forest)]"
          >
            ← Pipeline
          </Link>
          <h1 className="text-3xl text-[var(--forest)]">
            {opp.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            <Badge variant="muted">
              {STAGE_LABELS[opp.stage as OpportunityStage] || opp.stage}
            </Badge>
            <Badge variant="outline">{opp.sourceId}</Badge>
            {opp.isSynthetic ? <Badge variant="warn">Synthetic demo</Badge> : null}
            {opp.amendmentOfExternalId ? (
              <Badge variant="outline">Amendment of {opp.amendmentOfExternalId}</Badge>
            ) : null}
          </div>
        </div>
        <OpportunityActions
          opportunityId={opp.id}
          stage={opp.stage}
          stages={[...OPPORTUNITY_STAGES]}
        />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--forest)]/10 pb-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/opportunities/${id}?tab=${t.key}`}
            className={`rounded-md px-3 py-1.5 text-sm ${
              active === t.key
                ? "bg-[var(--forest)] text-[var(--cloud)]"
                : "hover:bg-[var(--forest)]/8"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {active === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
              <CardDescription>Source-attributed metadata</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <span className="text-[var(--charcoal)]/55">Agency:</span>{" "}
                {opp.agency || "—"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">Location:</span>{" "}
                {opp.location || "—"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">Due:</span>{" "}
                {opp.dueAt
                  ? new Date(opp.dueAt).toLocaleString("en-US", {
                      timeZone: "Europe/Paris",
                    })
                  : "—"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">Set-aside:</span>{" "}
                {opp.setAside || "—"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">NAICS:</span> {opp.naics || "[]"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">PSC:</span> {opp.psc || "[]"}
              </p>
              <p>
                <span className="text-[var(--charcoal)]/55">Solicitation #:</span>{" "}
                {opp.solicitationNumber || "—"}
              </p>
              {opp.sourceUrl ? (
                <p>
                  <a
                    className="text-[var(--forest)] underline"
                    href={opp.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open source notice
                  </a>
                </p>
              ) : null}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-[var(--charcoal)]/75">
              <p className="whitespace-pre-wrap">
                {opp.summary || "No summary yet."}
              </p>
              <form action={createApplicationFromOpportunity.bind(null, opp.id)}>
                <Button type="submit">Open SF 330 application</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {active === "assistant" ? (
        intelligenceSnapshot ? (
          <IntelligenceAnalysisPanel snapshot={intelligenceSnapshot} />
        ) : (
          <EmptyState
            title="Bidora Intelligence analysis unavailable"
            description="Could not assemble verified analysis for this opportunity."
          />
        )
      ) : null}

      {active === "brief" ? (
        brief ? (
          <PursuitBriefPanel brief={brief} />
        ) : (
          <EmptyState
            title="Brief unavailable"
            description="Could not assemble a pursuit brief for this opportunity."
          />
        )
      ) : null}

      {active === "documents" ? (
        <div className="space-y-4">
          <DocumentUploadForm opportunityId={opp.id} />
          {docs.length === 0 ? (
            <EmptyState
              title="No documents yet"
              description="Upload solicitation PDF/DOCX/TXT. Files are stored under data/uploads and parsed via async jobs."
            />
          ) : (
            <div className="space-y-2">
              {docs.map((d) => (
                <Card key={d.id}>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-base">{d.filename}</CardTitle>
                      <CardDescription>
                        {d.contentType} · {d.byteSize} bytes
                      </CardDescription>
                    </div>
                    <Badge variant={d.parseStatus === "ready" ? "mint" : "warn"}>
                      {d.parseStatus}
                    </Badge>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {active === "requirements" ? (
        <div className="space-y-4">
          {!aiConfigured() ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              AI extraction is unavailable without <code>OPENAI_API_KEY</code> or{" "}
              <code>ANTHROPIC_API_KEY</code>. Heuristic extractions (when documents
              are parsed) are labeled and cite source spans when possible.
            </div>
          ) : null}
          {reqs.length === 0 ? (
            <EmptyState
              title="No requirements extracted"
              description="Upload and parse a solicitation document to populate this tab. Full AI citation extraction lands with Phase 3 when a provider is wired."
            />
          ) : (
            <ul className="space-y-3">
              {reqs.map((r) => (
                <Card key={r.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base">{r.label}</CardTitle>
                      <Badge variant="outline">{r.category}</Badge>
                      {r.isKnockout ? <Badge variant="warn">KO</Badge> : null}
                      <Badge variant="muted">{r.source}</Badge>
                    </div>
                    <CardDescription>{r.detail}</CardDescription>
                  </CardHeader>
                  {r.citationText ? (
                    <CardContent className="text-xs text-[var(--charcoal)]/60">
                      Cite: “{r.citationText}”
                      {r.confidence != null
                        ? ` · confidence ${Math.round(r.confidence * 100)}%`
                        : ""}
                    </CardContent>
                  ) : null}
                </Card>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {active === "matching" ? (
        <MatchPanel orgId={session.orgId} opportunityId={id} />
      ) : null}

      {active === "eligibility" ? (
        <EligibilityPanel orgId={session.orgId} opportunityId={id} />
      ) : null}

      {active === "collab" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[var(--charcoal)]/65">
              Assignments, tasks, comments, and activity for this pursuit.
            </p>
            <Link
              href={`/assistant?opportunityId=${id}&view=chat`}
              className="text-sm text-[var(--forest)] underline-offset-2 hover:underline"
            >
              Open Bidora Intelligence chat →
            </Link>
          </div>
          <CollabPanel
            opportunityId={id}
            members={members.map((m) => ({
              id: m.id,
              fullName: m.fullName,
              email: m.email,
            }))}
            ownerMemberId={opp.ownerMemberId}
            tasks={tasks}
            comments={commentRows.map((c) => ({
              id: c.comment.id,
              body: c.comment.body,
              authorName: c.authorName,
              createdAt: c.comment.createdAt,
            }))}
            activity={activityRows.map((a) => ({
              id: a.log.id,
              action: a.log.action,
              createdAt: a.log.createdAt,
              actorName: a.actorName,
            }))}
          />
        </div>
      ) : null}

      {active === "events" ? (
        events.length === 0 ? (
          <EmptyState
            title="No procedure updates"
            description="Amendments and deadline changes from ingest appear here. Use Notifications → refresh amendment monitoring to fan out in-app alerts from stored events (no fake live portal sync)."
          />
        ) : (
          <ul className="space-y-3">
            {events.map((e) => (
              <Card key={e.id}>
                <CardHeader>
                  <CardTitle className="text-base">{e.title}</CardTitle>
                  <CardDescription>
                    {e.eventType} ·{" "}
                    {new Date(e.occurredAt).toLocaleString("en-US", {
                      timeZone: "Europe/Paris",
                    })}
                  </CardDescription>
                </CardHeader>
                {e.body ? (
                  <CardContent className="text-sm text-[var(--charcoal)]/70">
                    {e.body}
                  </CardContent>
                ) : null}
              </Card>
            ))}
          </ul>
        )
      ) : null}

      {active === "jobs" ? (
        jobRows.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Document parse and requirement extraction jobs show status here."
          />
        ) : (
          <ul className="space-y-2">
            {jobRows.map((j) => (
              <Card key={j.id}>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">{j.kind}</CardTitle>
                    <CardDescription>
                      {j.createdAt}
                      {j.error ? ` · ${j.error}` : ""}
                    </CardDescription>
                  </div>
                  <Badge variant={j.status === "succeeded" ? "mint" : "warn"}>
                    {j.status}
                  </Badge>
                </CardHeader>
              </Card>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

export default async function OpportunityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" ? sp.tab : "overview";

  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <DetailBody id={id} tab={tab} />
    </Suspense>
  );
}
