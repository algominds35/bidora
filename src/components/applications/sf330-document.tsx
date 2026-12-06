"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  draftSectionHAction,
  updateSectionFields,
  type ActionState,
} from "@/lib/applications/actions";
import { SF330_SECTIONS } from "@/lib/applications/sf330";
import { VerificationBadge } from "@/components/applications/verification-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = {};

function Feedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p className="text-sm text-red-700" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return <p className="text-sm text-[var(--forest)]">{state.message}</p>;
  }
  return null;
}

function PresencePill({
  value,
  label,
}: {
  value: unknown;
  label?: string;
}) {
  const empty =
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0);
  if (empty) {
    return (
      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-900">
        {label || "Missing"}
      </span>
    );
  }
  return null;
}

function Field({
  label,
  gsa,
  children,
  hint,
}: {
  label: string;
  gsa?: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-2">
        <Label className="text-[13px] text-[var(--forest)]">{label}</Label>
        {gsa ? (
          <span className="text-[10px] uppercase tracking-wide text-[var(--charcoal)]/45">
            {gsa}
          </span>
        ) : null}
        {hint}
      </div>
      {children}
    </div>
  );
}

type SectionRow = {
  id: string;
  sectionKey: string;
  title: string;
  verificationStatus: string;
  source: string;
  contentParsed: Record<string, unknown>;
};

export function Sf330Document({
  applicationId,
  opportunityId,
  sections,
  isSynthetic,
}: {
  applicationId: string;
  opportunityId?: string | null;
  sections: SectionRow[];
  isSynthetic?: boolean;
}) {
  const byKey = useMemo(() => {
    const map = new Map<string, SectionRow>();
    for (const s of sections) map.set(s.sectionKey, s);
    return map;
  }, [sections]);

  return (
    <div className="space-y-5">
      <Card className="border-[var(--forest)]/15 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Standard Form 330 — Architect-Engineer Qualifications
          </CardTitle>
          <CardDescription>
            Professional preview mapped to GSA SF 330 (REV. 7/2021). Amber marks
            missing or unverified fields. Signatures are never fabricated.
            {isSynthetic ? " Synthetic demonstration data is labeled." : ""}
          </CardDescription>
        </CardHeader>
      </Card>

      {SF330_SECTIONS.map((def) => {
        const section = byKey.get(def.key);
        if (!section) return null;
        return (
          <SectionShell
            key={def.key}
            def={def}
            section={section}
            applicationId={applicationId}
            opportunityId={opportunityId}
          />
        );
      })}
    </div>
  );
}

function SectionShell({
  def,
  section,
  applicationId,
  opportunityId,
}: {
  def: (typeof SF330_SECTIONS)[number];
  section: SectionRow;
  applicationId: string;
  opportunityId?: string | null;
}) {
  const highlight =
    section.verificationStatus === "missing" ||
    section.verificationStatus === "unverified";
  return (
    <Card
      id={`section-${def.key}`}
      className={highlight ? "border-amber-300/80 bg-amber-50/30" : undefined}
    >
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">{def.title}</CardTitle>
          <CardDescription>
            {def.description} · {def.gsaBlocks} · Part {def.part}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <VerificationBadge status={section.verificationStatus} />
          <Badge variant="outline">{section.source}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <SectionBody
          sectionKey={def.key}
          content={section.contentParsed}
          applicationId={applicationId}
          opportunityId={opportunityId}
        />
      </CardContent>
    </Card>
  );
}

function SectionBody({
  sectionKey,
  content,
  applicationId,
  opportunityId,
}: {
  sectionKey: string;
  content: Record<string, unknown>;
  applicationId: string;
  opportunityId?: string | null;
}) {
  switch (sectionKey) {
    case "sf330_a":
      return (
        <SectionAForm
          content={content}
          applicationId={applicationId}
          opportunityId={opportunityId}
        />
      );
    case "sf330_b":
      return (
        <SectionBForm
          content={content}
          applicationId={applicationId}
          opportunityId={opportunityId}
        />
      );
    case "sf330_c":
      return <SectionCView content={content} />;
    case "sf330_d":
      return <OrgChartView content={content} />;
    case "sf330_e":
      return <ResumePages content={content} />;
    case "sf330_f":
      return <ProjectPages content={content} />;
    case "sf330_g":
      return <ParticipationMatrix content={content} />;
    case "sf330_h":
      return (
        <SectionHForm
          content={content}
          applicationId={applicationId}
          opportunityId={opportunityId}
        />
      );
    case "sf330_i":
      return (
        <SectionIForm
          content={content}
          applicationId={applicationId}
          opportunityId={opportunityId}
        />
      );
    case "sf330_part2":
      return <Part2View content={content} />;
    default:
      return (
        <p className="text-[var(--charcoal)]/55">Unsupported section.</p>
      );
  }
}

function EditableSectionForm({
  applicationId,
  opportunityId,
  sectionKey,
  initial,
  children,
}: {
  applicationId: string;
  opportunityId?: string | null;
  sectionKey: string;
  initial: Record<string, string>;
  children: (vals: Record<string, string>, set: (k: string, v: string) => void) => React.ReactNode;
}) {
  const [vals, setVals] = useState(initial);
  const [state, action, pending] = useActionState(updateSectionFields, initial);
  const set = (k: string, v: string) => setVals((prev) => ({ ...prev, [k]: v }));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <input type="hidden" name="sectionKey" value={sectionKey} />
      <input type="hidden" name="fieldsJson" value={JSON.stringify(vals)} />
      {children(vals, set)}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save section"}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

function SectionAForm({
  content,
  applicationId,
  opportunityId,
}: {
  content: Record<string, unknown>;
  applicationId: string;
  opportunityId?: string | null;
}) {
  const initial = {
    titleAndLocation: String(content.titleAndLocation || ""),
    publicNoticeDate: String(content.publicNoticeDate || "").slice(0, 10),
    solicitationNumber: String(content.solicitationNumber || ""),
    agency: String(content.agency || ""),
    projectTitle: String(content.projectTitle || ""),
    location: String(content.location || ""),
    noticeType: String(content.noticeType || ""),
  };
  return (
    <div className="space-y-3">
      {content.isSyntheticOpportunity ? (
        <Badge variant="warn">Synthetic demo opportunity</Badge>
      ) : null}
      <p className="text-xs text-[var(--charcoal)]/60">
        Project limit: {String(content.projectLimit || 10)} (
        {content.projectLimitSource === "solicitation_instruction"
          ? "from solicitation instructions"
          : "GSA default of 10"})
      </p>
      <EditableSectionForm
        applicationId={applicationId}
        opportunityId={opportunityId}
        sectionKey="sf330_a"
        initial={initial}
      >
        {(vals, set) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="1. Title and Location" gsa="Block 1" hint={<PresencePill value={vals.titleAndLocation} />}>
              <Input
                value={vals.titleAndLocation}
                onChange={(e) => set("titleAndLocation", e.target.value)}
              />
            </Field>
            <Field label="2. Public Notice Date" gsa="Block 2" hint={<PresencePill value={vals.publicNoticeDate} />}>
              <Input
                type="date"
                value={vals.publicNoticeDate}
                onChange={(e) => set("publicNoticeDate", e.target.value)}
              />
            </Field>
            <Field label="3. Solicitation or Project Number" gsa="Block 3" hint={<PresencePill value={vals.solicitationNumber} />}>
              <Input
                value={vals.solicitationNumber}
                onChange={(e) => set("solicitationNumber", e.target.value)}
              />
            </Field>
            <Field label="Agency" hint={<PresencePill value={vals.agency} />}>
              <Input value={vals.agency} onChange={(e) => set("agency", e.target.value)} />
            </Field>
          </div>
        )}
      </EditableSectionForm>
    </div>
  );
}

function SectionBForm({
  content,
  applicationId,
  opportunityId,
}: {
  content: Record<string, unknown>;
  applicationId: string;
  opportunityId?: string | null;
}) {
  const initial = {
    contactName: String(content.contactName || ""),
    title: String(content.title || ""),
    firmName: String(content.firmName || ""),
    phone: String(content.phone || ""),
    fax: String(content.fax || ""),
    email: String(content.email || ""),
  };
  return (
    <EditableSectionForm
      applicationId={applicationId}
      opportunityId={opportunityId}
      sectionKey="sf330_b"
      initial={initial}
    >
      {(vals, set) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="4. Name" gsa="Block 4" hint={<PresencePill value={vals.contactName} />}>
            <Input value={vals.contactName} onChange={(e) => set("contactName", e.target.value)} />
          </Field>
          <Field label="5. Title" gsa="Block 5" hint={<PresencePill value={vals.title} />}>
            <Input value={vals.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="6. Name of Firm" gsa="Block 6" hint={<PresencePill value={vals.firmName} />}>
            <Input value={vals.firmName} onChange={(e) => set("firmName", e.target.value)} />
          </Field>
          <Field label="7. Telephone" gsa="Block 7" hint={<PresencePill value={vals.phone} />}>
            <Input value={vals.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="Fax" gsa="Block 7" hint={<PresencePill value={vals.fax} label="N/A / missing" />}>
            <Input value={vals.fax} onChange={(e) => set("fax", e.target.value)} placeholder="Optional" />
          </Field>
          <Field label="8. E-mail" gsa="Block 8" hint={<PresencePill value={vals.email} />}>
            <Input value={vals.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
        </div>
      )}
    </EditableSectionForm>
  );
}

function SectionCView({ content }: { content: Record<string, unknown> }) {
  const partners =
    (content.partners as Array<{
      partnerName: string;
      role: string;
      address?: string;
      contactName?: string | null;
    }>) || [];
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-[var(--forest)]/12 bg-white p-3">
        <p className="text-[11px] uppercase tracking-wide text-[var(--charcoal)]/45">
          Blocks 9–11 · Prime
        </p>
        <p className="mt-1 font-medium text-[var(--forest)]">
          {String(content.primeFirm || "(missing firm)")}
        </p>
        <p className="text-xs text-[var(--charcoal)]/60">
          Role: {String(content.roleInContract || "Prime")} · UEI{" "}
          {String(content.uei || "(missing)")} · CAGE{" "}
          {String(content.cageCode || "(missing)")}
        </p>
        <p className="text-xs text-[var(--charcoal)]/55">
          {String(content.address || "(address missing)")}
        </p>
      </div>
      {partners.length === 0 ? (
        <p className="text-xs text-[var(--charcoal)]/55">
          No associated firms / subconsultants listed. Add partners on the Partners tab —
          do not invent teaming relationships.
        </p>
      ) : (
        <ul className="space-y-2">
          {partners.map((p, i) => (
            <li
              key={`${p.partnerName}-${i}`}
              className="rounded-lg border border-[var(--forest)]/10 bg-white px-3 py-2"
            >
              <p className="font-medium">{p.partnerName}</p>
              <p className="text-xs text-[var(--charcoal)]/55">
                Role: {p.role}
                {p.contactName ? ` · ${p.contactName}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OrgChartView({ content }: { content: Record<string, unknown> }) {
  const chart = content.chart as
    | {
        nodes?: Array<{
          id: string;
          name: string;
          role: string | null;
          firmName?: string;
          level?: number;
        }>;
        edges?: Array<{ from: string; to: string; label?: string }>;
      }
    | undefined;
  const nodes = chart?.nodes || [];
  const lead = nodes.find((n) => n.level === 0) || nodes[0];
  const reports = nodes.filter((n) => n.id !== lead?.id);

  if (!nodes.length) {
    return (
      <p className="text-[var(--charcoal)]/55">
        No key personnel selected — organizational chart cannot be drafted.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--charcoal)]/60">
        {String(content.note || "")}
      </p>
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--forest)]/20 bg-white px-4 py-6">
        {lead ? (
          <div className="min-w-[220px] rounded-lg border-2 border-[var(--forest)]/30 bg-[var(--mint)]/20 px-4 py-3 text-center shadow-sm">
            <p className="font-semibold text-[var(--forest)]">{lead.name}</p>
            <p className="text-xs text-[var(--charcoal)]/65">{lead.role || "Role TBD"}</p>
            <p className="text-[10px] text-[var(--charcoal)]/45">{lead.firmName}</p>
          </div>
        ) : null}
        {reports.length ? (
          <>
            <div className="h-6 w-px bg-[var(--forest)]/30" />
            <div className="flex flex-wrap justify-center gap-3">
              {reports.map((n) => (
                <div
                  key={n.id}
                  className="min-w-[160px] rounded-lg border border-[var(--forest)]/15 bg-white px-3 py-2 text-center"
                >
                  <p className="text-sm font-medium">{n.name}</p>
                  <p className="text-[11px] text-[var(--charcoal)]/60">
                    {n.role || "Role TBD"}
                  </p>
                  <p className="text-[10px] text-[var(--charcoal)]/45">{n.firmName}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </div>
      <Badge variant="warn">Draft chart — confirm reporting lines</Badge>
    </div>
  );
}

function ResumePages({ content }: { content: Record<string, unknown> }) {
  const personnel =
    (content.personnel as Array<{
      employeeId: string;
      fullName: string;
      roleInContract: string | null;
      yearsExperience: number | null;
      yearsWithFirm: number | null;
      firmName: string;
      firmLocation: string;
      education: string | null;
      currentRegistration: string | null;
      otherQualifications: string | null;
      relevantProjects: Array<{
        titleAndLocation: string;
        yearCompleted: number | null;
        roleOnProject: string | null;
        description: string | null;
        withCurrentFirm?: boolean;
      }>;
      isSynthetic?: boolean;
      missingFields: string[];
      verificationStatus: string;
    }>) || [];

  if (!personnel.length) {
    return <p className="text-[var(--charcoal)]/55">No key personnel selected.</p>;
  }

  return (
    <div className="space-y-4">
      {personnel.map((p, idx) => (
        <article
          key={p.employeeId}
          className="rounded-xl border border-[var(--forest)]/12 bg-white p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[var(--charcoal)]/45">
                Resume {idx + 1} · Blocks 12–19
              </p>
              <h3 className="text-base font-semibold text-[var(--forest)]">
                {p.fullName}
              </h3>
              <p className="text-sm text-[var(--charcoal)]/70">
                13. Role in this contract: {p.roleInContract || "(missing)"}
              </p>
            </div>
            <div className="flex gap-2">
              <VerificationBadge status={p.verificationStatus} />
              {p.isSynthetic ? <Badge variant="warn">Synthetic demo</Badge> : null}
            </div>
          </div>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
            <div>
              <dt className="text-[var(--charcoal)]/45">14a. Years experience</dt>
              <dd>{p.yearsExperience ?? <PresencePill value={null} />}</dd>
            </div>
            <div>
              <dt className="text-[var(--charcoal)]/45">14b. With current firm</dt>
              <dd>{p.yearsWithFirm ?? <PresencePill value={null} />}</dd>
            </div>
            <div>
              <dt className="text-[var(--charcoal)]/45">15. Firm name and location</dt>
              <dd>
                {p.firmName}
                {p.firmLocation ? ` — ${p.firmLocation}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--charcoal)]/45">16. Education</dt>
              <dd>
                {p.education || <PresencePill value={null} label="Missing — not invented" />}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--charcoal)]/45">17. Current professional registration</dt>
              <dd>
                {p.currentRegistration || (
                  <PresencePill value={null} label="None on file — not invented" />
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--charcoal)]/45">18. Other professional qualifications</dt>
              <dd className="text-[var(--charcoal)]/75">
                {p.otherQualifications || <PresencePill value={null} />}
              </dd>
            </div>
          </dl>
          <div className="mt-3 border-t border-[var(--forest)]/8 pt-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--charcoal)]/45">
              19. Relevant projects (verified links only, max 5)
            </p>
            {p.relevantProjects?.length ? (
              <ul className="mt-2 space-y-2">
                {p.relevantProjects.map((rp, i) => (
                  <li key={`${p.employeeId}-rp-${i}`} className="rounded-md bg-[var(--cloud)] px-3 py-2 text-xs">
                    <p className="font-medium">{rp.titleAndLocation}</p>
                    <p className="text-[var(--charcoal)]/55">
                      Year completed: {rp.yearCompleted || "(incomplete / missing)"} · Role:{" "}
                      {rp.roleOnProject || "(missing)"}
                      {rp.withCurrentFirm ? " · With current firm" : ""}
                    </p>
                    {rp.description ? (
                      <p className="mt-1 text-[var(--charcoal)]/70">{rp.description}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-amber-800">
                No verified project–personnel links for this person among selected example projects.
              </p>
            )}
          </div>
          {p.missingFields?.length ? (
            <p className="mt-2 text-xs text-amber-800">
              Missing: {p.missingFields.join(", ")}
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
}

function ProjectPages({ content }: { content: Record<string, unknown> }) {
  const projects =
    (content.projects as Array<{
      projectId: string;
      keyNumber: number;
      name: string;
      titleAndLocation: string;
      yearCompletedServices: number | null;
      yearCompletedConstruction: number | null;
      ownerClient: string | null;
      ownerContactName: string | null;
      ownerContactPhone: string | null;
      scopeSummary: string | null;
      firmRole: string | null;
      constructionCost: number | null;
      firmsInvolved: Array<{ firmName: string; role: string; location?: string }>;
      isSynthetic?: boolean;
      verificationStatus: string;
      missingFields: string[];
    }>) || [];

  return (
    <div className="space-y-4">
      {content.projectLimitNote ? (
        <p className="text-xs text-[var(--charcoal)]/60">
          {String(content.projectLimitNote)}
        </p>
      ) : null}
      {!projects.length ? (
        <p className="text-[var(--charcoal)]/55">No example projects selected.</p>
      ) : (
        projects.map((p) => (
          <article
            key={p.projectId}
            className="rounded-xl border border-[var(--forest)]/12 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--charcoal)]/45">
                  Example project {p.keyNumber} · Blocks 20–25
                </p>
                <h3 className="text-base font-semibold text-[var(--forest)]">
                  21. {p.titleAndLocation || p.name}
                </h3>
              </div>
              <div className="flex gap-2">
                <VerificationBadge status={p.verificationStatus} />
                {p.isSynthetic ? <Badge variant="warn">Synthetic demo</Badge> : null}
              </div>
            </div>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
              <div>
                <dt className="text-[var(--charcoal)]/45">22. Year completed (services)</dt>
                <dd>{p.yearCompletedServices ?? <PresencePill value={null} />}</dd>
              </div>
              <div>
                <dt className="text-[var(--charcoal)]/45">22. Year completed (construction)</dt>
                <dd>{p.yearCompletedConstruction ?? <PresencePill value={null} />}</dd>
              </div>
              <div>
                <dt className="text-[var(--charcoal)]/45">23a. Project owner</dt>
                <dd>{p.ownerClient || <PresencePill value={null} />}</dd>
              </div>
              <div>
                <dt className="text-[var(--charcoal)]/45">23b–c. Owner point of contact</dt>
                <dd>
                  {p.ownerContactName || p.ownerContactPhone ? (
                    `${p.ownerContactName || ""} ${p.ownerContactPhone || ""}`.trim()
                  ) : (
                    <PresencePill value={null} label="Missing — not invented" />
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--charcoal)]/45">
                  24. Brief description and relevance
                </dt>
                <dd className="mt-1 text-[var(--charcoal)]/75">
                  {p.scopeSummary || <PresencePill value={null} />}
                  {p.constructionCost
                    ? ` · Construction cost on file: $${Number(p.constructionCost).toLocaleString("en-US")}`
                    : ""}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[var(--charcoal)]/45">25. Firms from Section C involved</dt>
                <dd>
                  {(p.firmsInvolved || []).map((f, i) => (
                    <span key={`${p.projectId}-f-${i}`} className="mr-3">
                      {f.firmName} ({f.role})
                      {f.location ? ` — ${f.location}` : ""}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
            {p.missingFields?.length ? (
              <p className="mt-2 text-xs text-amber-800">
                Missing: {p.missingFields.join(", ")}
              </p>
            ) : null}
          </article>
        ))
      )}
    </div>
  );
}

function ParticipationMatrix({ content }: { content: Record<string, unknown> }) {
  const projectKeys =
    (content.projectKeys as Array<{ keyNumber: number; title: string }>) || [];
  const grid =
    (content.grid as Array<{
      name: string;
      roleInContract: string | null;
      marks: Array<{
        projectKey: number;
        participates: boolean;
        roleOnProject: string | null;
      }>;
    }>) || [];

  if (!projectKeys.length || !grid.length) {
    return (
      <p className="text-sm text-amber-900">
        {String(
          content.note ||
            "Matrix unavailable — select projects and personnel with verified project relationships.",
        )}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--charcoal)]/60">{String(content.note || "")}</p>
      <div className="overflow-x-auto rounded-lg border border-[var(--forest)]/12 bg-white">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[var(--cloud)] text-left">
              <th className="border-b border-[var(--forest)]/10 px-3 py-2 font-medium">
                26. Name
              </th>
              <th className="border-b border-[var(--forest)]/10 px-3 py-2 font-medium">
                27. Role
              </th>
              {projectKeys.map((pk) => (
                <th
                  key={pk.keyNumber}
                  className="border-b border-[var(--forest)]/10 px-2 py-2 text-center font-medium"
                  title={pk.title}
                >
                  {pk.keyNumber}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row) => (
              <tr key={row.name} className="border-b border-[var(--forest)]/8">
                <td className="px-3 py-2 font-medium">{row.name}</td>
                <td className="px-3 py-2 text-[var(--charcoal)]/65">
                  {row.roleInContract || "—"}
                </td>
                {row.marks.map((m) => (
                  <td
                    key={`${row.name}-${m.projectKey}`}
                    className="px-2 py-2 text-center"
                    title={m.roleOnProject || undefined}
                  >
                    {m.participates ? (
                      <span className="font-semibold text-[var(--forest)]">X</span>
                    ) : (
                      <span className="text-[var(--charcoal)]/25">·</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--charcoal)]/45">
          29. Example projects key
        </p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs text-[var(--charcoal)]/70">
          {projectKeys.map((pk) => (
            <li key={pk.keyNumber}>{pk.title}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function SectionHForm({
  content,
  applicationId,
  opportunityId,
}: {
  content: Record<string, unknown>;
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [narrative, setNarrative] = useState(String(content.narrative || ""));
  const [saveState, saveAction, savePending] = useActionState(
    updateSectionFields,
    initial,
  );
  const [draftState, draftAction, draftPending] = useActionState(
    draftSectionHAction,
    initial,
  );

  useEffect(() => {
    setNarrative(String(content.narrative || ""));
  }, [content.narrative]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--charcoal)]/60">
        {String(content.disclaimer || "")}
      </p>
      <form action={saveAction} className="space-y-3">
        <input type="hidden" name="applicationId" value={applicationId} />
        {opportunityId ? (
          <input type="hidden" name="opportunityId" value={opportunityId} />
        ) : null}
        <input type="hidden" name="sectionKey" value="sf330_h" />
        <input
          type="hidden"
          name="fieldsJson"
          value={JSON.stringify({ narrative })}
        />
        <Field label="30. Additional information" gsa="Block 30">
          <textarea
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            rows={10}
            className="w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
            placeholder="Address evaluation factors using verified firm evidence only."
          />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={savePending}>
            {savePending ? "Saving…" : "Save narrative"}
          </Button>
          <Feedback state={saveState} />
        </div>
      </form>
      <form action={draftAction} className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="applicationId" value={applicationId} />
        {opportunityId ? (
          <input type="hidden" name="opportunityId" value={opportunityId} />
        ) : null}
        <Button type="submit" variant="secondary" size="sm" disabled={draftPending}>
          {draftPending
            ? "Drafting…"
            : "AI-assist draft from verified facts + criteria"}
        </Button>
        <Feedback state={draftState} />
      </form>
      {content.aiModel ? (
        <p className="text-[11px] text-[var(--charcoal)]/50">
          Last AI assist: {String(content.aiModel)}
          {content.aiDraftAt
            ? ` · ${new Date(String(content.aiDraftAt)).toLocaleString("en-US", {
                timeZone: "Europe/Paris",
              })} Europe/Paris`
            : ""}
        </p>
      ) : null}
    </div>
  );
}

function SectionIForm({
  content,
  applicationId,
  opportunityId,
}: {
  content: Record<string, unknown>;
  applicationId: string;
  opportunityId?: string | null;
}) {
  const initial = {
    representativeName: String(content.representativeName || ""),
    representativeTitle: String(content.representativeTitle || ""),
  };
  return (
    <div className="space-y-4">
      <EditableSectionForm
        applicationId={applicationId}
        opportunityId={opportunityId}
        sectionKey="sf330_i"
        initial={initial}
      >
        {(vals, set) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="33. Name"
              gsa="Block 33"
              hint={<PresencePill value={vals.representativeName} />}
            >
              <Input
                value={vals.representativeName}
                onChange={(e) => set("representativeName", e.target.value)}
              />
            </Field>
            <Field
              label="33. Title"
              gsa="Block 33"
              hint={<PresencePill value={vals.representativeTitle} />}
            >
              <Input
                value={vals.representativeTitle}
                onChange={(e) => set("representativeTitle", e.target.value)}
              />
            </Field>
          </div>
        )}
      </EditableSectionForm>
      <div className="rounded-lg border border-dashed border-[var(--forest)]/25 bg-white px-4 py-3 text-sm">
        <p className="font-medium text-[var(--forest)]">
          31–32. Signature of authorized representative and date
        </p>
        <p className="mt-2 text-[var(--charcoal)]/70">
          Signature: <span className="font-semibold">BLANK</span>
        </p>
        <p className="mt-1 text-xs text-[var(--charcoal)]/55">
          {String(
            content.signatureNote ||
              "Left blank by design — Bidora never fabricates signatures.",
          )}
        </p>
      </div>
    </div>
  );
}

function Part2View({ content }: { content: Record<string, unknown> }) {
  const offices =
    (content.offices as Array<{
      name: string;
      city: string | null;
      state: string | null;
      isHq?: boolean;
    }>) || [];
  const disciplines = (content.disciplines as string[]) || [];
  const sig = content.signature as
    | { signed?: boolean; note?: string }
    | undefined;

  return (
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            1. Solicitation number
          </p>
          <p>{String(content.solicitationNumber || "(not tied / missing)")}</p>
        </div>
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            2. Firm / branch office
          </p>
          <p className="font-medium">{String(content.legalName || "(missing)")}</p>
          <p className="text-xs text-[var(--charcoal)]/55">
            Brand: {String(content.brandName || "—")}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            3. Year established
          </p>
          <p>
            {content.yearEstablished != null ? (
              String(content.yearEstablished)
            ) : (
              <PresencePill value={null} />
            )}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            4. Unique Entity Identifier
          </p>
          <p>{String(content.uei || "(missing)")}</p>
        </div>
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            5. Ownership / entity type
          </p>
          <p>
            {String(content.legalEntityType || "") || (
              <PresencePill value={null} />
            )}
          </p>
          <p className="text-xs text-[var(--charcoal)]/55">
            Small business status:{" "}
            {String(content.smallBusinessStatus || "") || (
              <span className="text-amber-800">Not asserted</span>
            )}
          </p>
        </div>
        <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
          <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
            6. Point of contact
          </p>
          <p>
            {String(content.contactName || "") || <PresencePill value={null} />}
            {content.contactTitle ? ` — ${String(content.contactTitle)}` : ""}
          </p>
          <p className="text-xs text-[var(--charcoal)]/55">
            {String(content.contactEmail || "")} {String(content.contactPhone || "")}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
        <p className="text-[11px] uppercase text-[var(--charcoal)]/45">
          9. Employees by discipline (from verified profile)
        </p>
        <p className="mt-1">
          {disciplines.length ? disciplines.join(", ") : <PresencePill value={null} />}
        </p>
        <p className="mt-1 text-xs text-[var(--charcoal)]/55">
          Staff band on file:{" "}
          {String(content.employeeCountBand || "") || (
            <span className="text-amber-800">Missing</span>
          )}
        </p>
      </div>

      <div className="rounded-lg border border-[var(--forest)]/10 bg-white p-3">
        <p className="text-[11px] uppercase text-[var(--charcoal)]/45">Offices</p>
        <ul className="mt-1 space-y-1 text-xs">
          {offices.map((o) => (
            <li key={o.name}>
              {o.name}
              {o.isHq ? " (HQ)" : ""} — {[o.city, o.state].filter(Boolean).join(", ")}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[var(--charcoal)]/55">
          SAM: {String(content.samStatus || "(missing)")}
          {content.samExpiration ? ` · exp ${String(content.samExpiration)}` : ""}
        </p>
      </div>

      <div className="rounded-lg border border-dashed border-[var(--forest)]/25 bg-white px-4 py-3">
        <p className="font-medium text-[var(--forest)]">
          12. Authorized representative signature
        </p>
        <p className="mt-1 text-sm">
          Status: {sig?.signed ? "SIGNED" : "BLANK"}
        </p>
        <p className="text-xs text-[var(--charcoal)]/55">
          {sig?.note || "Left blank by design."}
        </p>
      </div>
    </div>
  );
}
