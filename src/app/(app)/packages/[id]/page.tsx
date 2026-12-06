import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/auth/session";
import { getApplicationWorkspace } from "@/lib/queries/applications";
import { removePartner } from "@/lib/applications/actions";
import { SF330_SECTIONS } from "@/lib/applications/sf330";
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
import { VerificationBadge } from "@/components/applications/verification-badge";
import {
  ApprovalForm,
  ComplianceRefreshForm,
  ExportForms,
  FinalizeForm,
  NarrativeForm,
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
        <div className="space-y-4">
          <p className="text-sm text-[var(--charcoal)]/65">
            Editable SF 330 Part I / II preview per GSA structure. Amber =
            missing or unverified source data.
          </p>
          {ws.sections.map((section) => {
            const def = SF330_SECTIONS.find((s) => s.key === section.sectionKey);
            const highlight =
              section.verificationStatus === "missing" ||
              section.verificationStatus === "unverified";
            return (
              <Card
                key={section.id}
                className={highlight ? "border-amber-300/80 bg-amber-50/40" : undefined}
                id={`section-${section.sectionKey}`}
              >
                <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                  <div>
                    <CardTitle className="text-base">{section.title}</CardTitle>
                    <CardDescription>
                      {def?.description}
                      {def ? ` · Part ${def.part}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <VerificationBadge status={section.verificationStatus} />
                    <Badge variant="outline">{section.source}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <SectionPreview
                    sectionKey={section.sectionKey}
                    content={section.contentParsed}
                  />
                  {section.sectionKey === "sf330_h" ? (
                    <NarrativeForm
                      applicationId={app.id}
                      opportunityId={app.opportunityId}
                      sectionKey="sf330_h"
                      narrative={String(
                        (section.contentParsed.narrative as string) || "",
                      )}
                    />
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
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

function SectionPreview({
  sectionKey,
  content,
}: {
  sectionKey: string;
  content: Record<string, unknown>;
}) {
  if (sectionKey === "sf330_e") {
    const personnel =
      (content.personnel as Array<{
        fullName: string;
        title: string;
        verificationStatus: string;
        missingFields: string[];
        licenses: unknown[];
      }>) || [];
    if (!personnel.length) {
      return <p className="text-[var(--charcoal)]/55">No personnel selected.</p>;
    }
    return (
      <ul className="space-y-2">
        {personnel.map((p) => (
          <li
            key={p.fullName}
            className={`rounded-md border px-3 py-2 ${
              p.verificationStatus !== "verified"
                ? "border-amber-300 bg-amber-50/60"
                : "border-[var(--forest)]/10"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {p.fullName} — {p.title || "(no title)"}
              </span>
              <VerificationBadge status={p.verificationStatus} />
            </div>
            <p className="text-xs text-[var(--charcoal)]/55">
              Licenses on file:{" "}
              {p.licenses?.length
                ? JSON.stringify(p.licenses)
                : "NONE — not invented"}
            </p>
            {p.missingFields?.length ? (
              <p className="text-xs text-amber-800">
                Missing: {p.missingFields.join(", ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    );
  }

  if (sectionKey === "sf330_f") {
    const projects =
      (content.projects as Array<{
        name: string;
        ownerClient: string | null;
        completionYear: number | null;
        verificationStatus: string;
        missingFields: string[];
        location: string;
      }>) || [];
    if (!projects.length) {
      return <p className="text-[var(--charcoal)]/55">No projects selected.</p>;
    }
    return (
      <ul className="space-y-2">
        {projects.map((p) => (
          <li
            key={p.name}
            className={`rounded-md border px-3 py-2 ${
              p.verificationStatus !== "verified"
                ? "border-amber-300 bg-amber-50/60"
                : "border-[var(--forest)]/10"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{p.name}</span>
              <VerificationBadge status={p.verificationStatus} />
            </div>
            <p className="text-xs text-[var(--charcoal)]/55">
              {p.ownerClient || "No owner"} · {p.completionYear || "?"} ·{" "}
              {p.location || "—"}
            </p>
            {p.missingFields?.length ? (
              <p className="text-xs text-amber-800">
                Missing: {p.missingFields.join(", ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    );
  }

  if (sectionKey === "sf330_part2") {
    const sig = content.signature as { signed?: boolean; note?: string } | undefined;
    return (
      <div className="space-y-1">
        <p>
          {String(content.legalName || "")} · UEI {String(content.uei || "(missing)")}{" "}
          · CAGE {String(content.cageCode || "(missing)")}
        </p>
        <p className="text-xs text-[var(--charcoal)]/55">
          SAM {String(content.samStatus || "(missing)")} · Established{" "}
          {String(content.yearEstablished || "—")} · Staff{" "}
          {String(content.employeeCountBand || "—")}
        </p>
        <p className="rounded-md border border-dashed border-[var(--forest)]/25 bg-white px-3 py-2 text-xs text-[var(--charcoal)]/70">
          Signature: {sig?.signed ? "SIGNED" : "BLANK"} —{" "}
          {sig?.note || "left blank by design"}
        </p>
      </div>
    );
  }

  return (
    <pre className="overflow-x-auto rounded-md bg-white/70 p-3 text-xs text-[var(--charcoal)]/80">
      {JSON.stringify(content, null, 2)}
    </pre>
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
