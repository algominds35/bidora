import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { getApplicationWorkspace } from "@/lib/queries/applications";
import { removePartner } from "@/lib/applications/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Sf330Document } from "@/components/applications/sf330-document";
import {
  ApprovalForm,
  ComplianceRefreshForm,
  ExportForms,
  FinalizeForm,
  PartnerForm,
  SelectionsForm,
} from "@/components/applications/application-forms";

const DEMO_STEPS = [
  { key: "prepare", label: "1. Prepare" },
  { key: "compliance", label: "2. Compliance" },
  { key: "approve", label: "3. Approve" },
  { key: "export", label: "4. Export" },
] as const;

async function WorkspaceBody({
  id,
  tab,
  demo,
  step,
}: {
  id: string;
  tab: string;
  demo: boolean;
  step: string;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const { ensureDemoReady, reconcileDbSession } = await import("@/lib/db");
  ensureDemoReady();
  reconcileDbSession(session);

  const {
    ensureDemoSf330Packages,
    isDemoOrgId,
    resolveApplicationId,
  } = await import("@/lib/applications/resolve");
  if (isDemoOrgId(session.orgId)) {
    ensureDemoSf330Packages(session.orgId);
  }

  const resolvedId =
    resolveApplicationId(session.orgId, id) || id;
  if (resolvedId !== id) {
    const qs = new URLSearchParams();
    if (tab) qs.set("tab", tab);
    if (demo) {
      qs.set("demo", "1");
      qs.set("step", step || "prepare");
    }
    const suffix = qs.toString();
    redirect(`/packages/${resolvedId}${suffix ? `?${suffix}` : ""}`);
  }

  const ws = getApplicationWorkspace(session.orgId, resolvedId);
  if (!ws) notFound();

  const tabs = [
    { key: "prepare", label: "Prepare" },
    { key: "sections", label: "SF 330 preview" },
    { key: "compliance", label: "Compliance" },
    { key: "approve", label: "Approve" },
    { key: "export", label: "Export" },
    { key: "partners", label: "Partners" },
  ] as const;

  const active = tabs.some((t) => t.key === tab)
    ? tab
    : demo
      ? step || "prepare"
      : "prepare";

  const { application: app, opportunity: opp } = ws;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Link
            href="/packages"
            className="text-xs text-[var(--charcoal)]/55 hover:text-[var(--forest)]"
          >
            ← Packages
          </Link>
          <h1 className="text-3xl text-[var(--forest)]">
            {app.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            <Badge variant="mint">{app.status}</Badge>
            <Badge variant="outline">{app.formType.toUpperCase()}</Badge>
            {opp?.isSynthetic ? (
              <Badge variant="warn">Synthetic demo</Badge>
            ) : null}
            {app.approvedAt ? (
              <Badge variant="mint">Human approved</Badge>
            ) : (
              <Badge variant="warn">Awaiting approval</Badge>
            )}
          </div>
          {opp ? (
            <p className="text-sm text-[var(--charcoal)]/65">
              Linked opportunity:{" "}
              <Link
                href={`/opportunities/${opp.id}`}
                className="text-[var(--forest)] underline-offset-2 hover:underline"
              >
                {opp.title}
              </Link>
              {opp.agency ? ` · ${opp.agency}` : ""}
            </p>
          ) : null}
        </div>
        <div className="text-right text-xs text-[var(--charcoal)]/55">
          <p>
            {ws.stats.selectedProjects} projects · {ws.stats.selectedEmployees}{" "}
            people
          </p>
          <p>
            {ws.stats.blockingFails} blocking · {ws.stats.judgmentCount} judgment
          </p>
        </div>
      </div>

      {demo ? (
        <Card className="border-[var(--mint)]/40 bg-[var(--mint)]/10">
          <CardHeader>
            <CardTitle className="text-base">Demo path — Northridge</CardTitle>
            <CardDescription>
              Walk prepare → compliance → approve → export. No fabricated
              signatures or qualifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {DEMO_STEPS.map((s) => (
              <Link
                key={s.key}
                href={`/packages/${id}?demo=1&step=${s.key}&tab=${s.key === "prepare" ? "prepare" : s.key}`}
                className={`rounded-md px-3 py-1.5 text-sm ${
                  (step || "prepare") === s.key
                    ? "bg-[var(--forest)] text-[var(--cloud)]"
                    : "bg-white/70 hover:bg-white"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-[var(--forest)]/10 pb-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/packages/${id}?tab=${t.key}${demo ? `&demo=1&step=${t.key}` : ""}`}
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

      {active === "prepare" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Checklist</CardTitle>
              <CardDescription>
                Track prepare → compliance → approve → export
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {ws.checklist.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center gap-3 text-sm"
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                        item.done
                          ? "bg-[var(--mint)] text-[var(--forest)]"
                          : "bg-[var(--forest)]/10 text-[var(--charcoal)]/50"
                      }`}
                    >
                      {item.done ? "✓" : "·"}
                    </span>
                    <span>
                      {item.label}
                      {item.required ? (
                        <span className="text-[var(--charcoal)]/45"> *</span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Populate from library</CardTitle>
              <CardDescription>
                Verified company profile + selected projects/people. Missing and
                unverified fields stay highlighted.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SelectionsForm
                applicationId={app.id}
                opportunityId={app.opportunityId}
                projects={ws.libraryProjects}
                employees={ws.libraryEmployees}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {active === "sections" ? (
        <Sf330Document
          applicationId={app.id}
          opportunityId={app.opportunityId}
          isSynthetic={Boolean(opp?.isSynthetic)}
          sections={ws.sections.map((section) => ({
            id: section.id,
            sectionKey: section.sectionKey,
            title: section.title,
            verificationStatus: section.verificationStatus,
            source: section.source,
            contentParsed: section.contentParsed,
          }))}
        />
      ) : null}

      {active === "compliance" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--charcoal)]/65">
              Requirements ↔ evidence. Deterministic gaps vs judgment calls.
              Links jump to application sections.
            </p>
            <ComplianceRefreshForm
              applicationId={app.id}
              opportunityId={app.opportunityId}
            />
          </div>
          {ws.checks.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-sm text-[var(--charcoal)]/55">
                No checks yet — refresh the compliance matrix after populating.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {ws.checks.map((c) => (
                <Card key={c.id}>
                  <CardContent className="flex flex-wrap items-start justify-between gap-3 py-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap gap-2">
                        <Badge
                          variant={
                            c.severity === "block"
                              ? "warn"
                              : c.status === "pass"
                                ? "mint"
                                : "outline"
                          }
                        >
                          {c.severity}
                        </Badge>
                        <Badge variant="outline">{c.issueKind}</Badge>
                        <Badge variant="muted">{c.status}</Badge>
                      </div>
                      <p className="text-sm">{c.message}</p>
                      <p className="text-xs text-[var(--charcoal)]/50">
                        {c.checkKey}
                        {c.requirementId
                          ? ` · requirement ${c.requirementId.slice(0, 8)}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 text-xs">
                      {c.sectionKey ? (
                        <Link
                          href={`/packages/${id}?tab=sections#section-${c.sectionKey}`}
                          className="text-[var(--forest)] underline-offset-2 hover:underline"
                        >
                          → {c.sectionKey}
                        </Link>
                      ) : null}
                      {c.requirementId && opp ? (
                        <Link
                          href={`/opportunities/${opp.id}?tab=requirements`}
                          className="text-[var(--forest)] underline-offset-2 hover:underline"
                        >
                          → requirement
                        </Link>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {ws.requirements.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Linked opportunity requirements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {ws.requirements.map((r) => (
                  <div key={r.id} className="flex justify-between gap-2">
                    <span>
                      {r.label}
                      {r.isKnockout ? (
                        <Badge variant="warn" className="ml-2">
                          knockout
                        </Badge>
                      ) : null}
                    </span>
                    <Link
                      href={`/opportunities/${opp?.id}?tab=requirements`}
                      className="text-xs text-[var(--forest)]"
                    >
                      Open
                    </Link>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {active === "approve" ? (
        <div className="space-y-4">
          {app.approvedAt ? (
            <Card>
              <CardContent className="space-y-3 py-6">
                <p className="text-sm">
                  Approved at{" "}
                  {new Date(app.approvedAt).toLocaleString("en-US", {
                    timeZone: "Europe/Paris",
                  })}{" "}
                  (Europe/Paris) by {app.approvedBy}.
                </p>
                <FinalizeForm
                  applicationId={app.id}
                  opportunityId={app.opportunityId}
                />
              </CardContent>
            </Card>
          ) : (
            <ApprovalForm
              applicationId={app.id}
              opportunityId={app.opportunityId}
            />
          )}
          <p className="text-xs text-[var(--charcoal)]/55">
            Blocking compliance issues (other than approval itself) must be
            cleared before approve. Signature blocks remain blank on export.
          </p>
        </div>
      ) : null}

      {active === "export" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Versioned exports</CardTitle>
              <CardDescription>
                PDF preview and ZIP package. Signature intentionally blank —
                never fabricated.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ExportForms
                applicationId={app.id}
                opportunityId={app.opportunityId}
              />
              {ws.versions.length === 0 ? (
                <p className="text-sm text-[var(--charcoal)]/55">
                  No versions yet. Export PDF to create v1.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {ws.versions.map((v) => (
                    <li
                      key={v.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--forest)]/10 px-3 py-2"
                    >
                      <span>
                        v{v.version}
                        {v.note ? ` — ${v.note}` : ""}
                        <span className="block text-xs text-[var(--charcoal)]/50">
                          {new Date(v.createdAt).toLocaleString("en-US", {
                            timeZone: "Europe/Paris",
                          })}{" "}
                          Europe/Paris
                        </span>
                      </span>
                      {v.exportStorageKey ? (
                        <Link
                          href={`/api/exports/${v.id}`}
                          className="text-[var(--forest)] underline-offset-2 hover:underline"
                        >
                          Download PDF
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {active === "partners" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Partners / subconsultants</CardTitle>
              <CardDescription>
                Lightweight association hooks for Section C — no full partner CRM.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <PartnerForm
                applicationId={app.id}
                opportunityId={app.opportunityId}
              />
              {ws.partners.length === 0 ? (
                <p className="text-sm text-[var(--charcoal)]/55">
                  No partners associated yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {ws.partners.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--forest)]/10 px-3 py-2 text-sm"
                    >
                      <span>
                        <span className="font-medium">{p.partnerName}</span>
                        <span className="text-[var(--charcoal)]/55">
                          {" "}
                          · {p.role}
                          {p.contactName ? ` · ${p.contactName}` : ""}
                        </span>
                      </span>
                      <form action={removePartner}>
                        <input type="hidden" name="partnerId" value={p.id} />
                        <input
                          type="hidden"
                          name="applicationId"
                          value={app.id}
                        />
                        {app.opportunityId ? (
                          <input
                            type="hidden"
                            name="opportunityId"
                            value={app.opportunityId}
                          />
                        ) : null}
                        <Button type="submit" variant="ghost" size="sm">
                          Remove
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}


export default async function PackageDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; demo?: string; step?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <WorkspaceBody
        id={id}
        tab={sp.tab || sp.step || "prepare"}
        demo={sp.demo === "1"}
        step={sp.step || "prepare"}
      />
    </Suspense>
  );
}
