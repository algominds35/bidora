"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { createApplicationFromOpportunity } from "@/lib/applications/actions";
import { Button } from "@/components/ui/button";
import { resolveDemoProjectCoverUrl } from "@/lib/demo/project-images";

export type MatchingProject = {
  id: string;
  name: string;
  score: number;
  explanation: string;
  coverImageUrl: string | null;
  constructionCost: number | null;
  completionYear: number | null;
  ownerClient: string | null;
  typology?: string | null;
  disciplines?: string[];
  scopeSummary?: string | null;
  firmRole?: string | null;
  squareFootage?: number | null;
  locationLabel?: string | null;
  isSynthetic?: boolean;
  hitDetails?: string[];
};

export type MatchingPerson = {
  id: string;
  fullName: string;
  title: string | null;
  score: number;
  explanation: string;
  photoUrl: string | null;
  yearsExperience: number | null;
  disciplines?: string[];
  licenses?: string[];
  resumeSummary?: string | null;
  isSynthetic?: boolean;
  hitDetails?: string[];
};

function money(n: number | null) {
  if (n == null) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function stripSynthetic(text: string | null | undefined): string {
  if (!text) return "";
  return text.replace(/^\[SYNTHETIC DEMO[^\]]*\]\s*/i, "").trim();
}

function ProjectEvidence({ p }: { p: MatchingProject }) {
  const hits = p.hitDetails?.length
    ? p.hitDetails
    : p.explanation
      ? [p.explanation]
      : [];
  const scope = stripSynthetic(p.scopeSummary);
  const meta = [
    p.typology ? `Facility: ${p.typology}` : null,
    p.disciplines?.length ? `Disciplines: ${p.disciplines.join(", ")}` : null,
    money(p.constructionCost) || p.squareFootage != null
      ? `Scale: ${[money(p.constructionCost), p.squareFootage != null ? `${p.squareFootage.toLocaleString()} SF` : null].filter(Boolean).join(" · ")}`
      : null,
    p.ownerClient ? `Past performance: ${p.ownerClient}` : null,
    p.firmRole ? `Firm role: ${p.firmRole}` : null,
    p.locationLabel ? `Location: ${p.locationLabel}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="mt-1.5 space-y-1">
      {hits.slice(0, 3).map((h) => (
        <p key={h} className="text-[11px] leading-snug text-[#4b5563]">
          {h}
        </p>
      ))}
      {scope ? (
        <p className="text-[11px] leading-snug text-[#6b7280]">
          Scope (record): {scope.slice(0, 160)}
          {scope.length > 160 ? "…" : ""}
        </p>
      ) : null}
      {meta.length > 0 ? (
        <p className="text-[10px] text-[#6b7280]">{meta.join(" · ")}</p>
      ) : null}
      {p.isSynthetic ? (
        <span className="inline-flex rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[10px] font-medium text-[#4b5563]">
          Synthetic demo data
        </span>
      ) : null}
    </div>
  );
}

function PersonEvidence({ p }: { p: MatchingPerson }) {
  const hits = p.hitDetails?.length
    ? p.hitDetails
    : p.explanation
      ? [p.explanation]
      : [];
  const quals = [
    p.title,
    p.yearsExperience != null ? `${p.yearsExperience} yrs experience` : null,
    p.disciplines?.length ? p.disciplines.join(", ") : null,
    p.licenses?.length ? `Licenses: ${p.licenses.join(", ")}` : null,
  ].filter(Boolean);

  return (
    <div className="mt-1.5 space-y-1">
      {quals.length ? (
        <p className="text-[11px] text-[#6b7280]">{quals.join(" · ")}</p>
      ) : null}
      {hits.slice(0, 3).map((h) => (
        <p key={h} className="text-[11px] leading-snug text-[#4b5563]">
          {h}
        </p>
      ))}
      {stripSynthetic(p.resumeSummary) ? (
        <p className="text-[11px] text-[#6b7280]">
          {stripSynthetic(p.resumeSummary).slice(0, 140)}
        </p>
      ) : null}
      {p.isSynthetic ? (
        <span className="inline-flex rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[10px] font-medium text-[#4b5563]">
          Synthetic demo data
        </span>
      ) : null}
    </div>
  );
}

export function MatchingAssetsTabs({
  projects,
  people,
  projectsHref,
  peopleHref,
  opportunityId,
  sf330Ok,
  applicationId,
  initialTab = "projects",
}: {
  projects: MatchingProject[];
  people: MatchingPerson[];
  projectsHref: string;
  peopleHref: string;
  opportunityId?: string;
  sf330Ok?: boolean;
  applicationId?: string | null;
  initialTab?: "projects" | "people";
}) {
  const [tab, setTab] = useState<"projects" | "people">(initialTab);
  const visibleProjects = projects.slice(0, 8);
  const visiblePeople = people.slice(0, 8);
  const defaultProjects = useMemo(
    () => new Set(visibleProjects.map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids only
    [projects],
  );
  const defaultPeople = useMemo(
    () => new Set(visiblePeople.map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids only
    [people],
  );
  const [selectedProjects, setSelectedProjects] =
    useState<Set<string>>(defaultProjects);
  const [selectedPeople, setSelectedPeople] =
    useState<Set<string>>(defaultPeople);

  const canSelectForSf330 = Boolean(sf330Ok && opportunityId && !applicationId);
  const createSf330 = opportunityId
    ? createApplicationFromOpportunity.bind(null, opportunityId)
    : null;

  function toggle(set: Set<string>, id: string, on: boolean) {
    const next = new Set(set);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  }

  return (
    <div className="mt-3">
      <div className="flex gap-4 border-b border-[#e5e7eb] text-[12px]">
        <button
          type="button"
          onClick={() => setTab("projects")}
          className={
            tab === "projects"
              ? "border-b-2 border-[#12382d] pb-2 font-semibold text-[#12382d]"
              : "pb-2 text-[#6b7280]"
          }
        >
          Recommended Projects ({visibleProjects.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("people")}
          className={
            tab === "people"
              ? "border-b-2 border-[#12382d] pb-2 font-semibold text-[#12382d]"
              : "pb-2 text-[#6b7280]"
          }
        >
          Recommended Personnel ({visiblePeople.length})
        </button>
      </div>

      {tab === "projects" ? (
        projects.length === 0 ? (
          <p className="mt-3 text-[13px] text-[#6b7280]">
            No verified project matches yet.{" "}
            <Link href={projectsHref} className="text-[#12382d] underline">
              Open projects tab
            </Link>
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {visibleProjects.map((p) => (
              <li key={p.id}>
                <div className="flex items-start gap-3 rounded-lg border border-[#eef0ee] p-2.5">
                  {canSelectForSf330 ? (
                    <input
                      type="checkbox"
                      className="mt-3 h-4 w-4 accent-[#12382d]"
                      checked={selectedProjects.has(p.id)}
                      onChange={(e) =>
                        setSelectedProjects(
                          toggle(selectedProjects, p.id, e.target.checked),
                        )
                      }
                      aria-label={`Include ${p.name} in SF 330 draft`}
                    />
                  ) : null}
                  <Link
                    href={`/projects/${p.id}`}
                    className="flex min-w-0 flex-1 items-start gap-3 hover:opacity-95"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        resolveDemoProjectCoverUrl(p.name, p.coverImageUrl) ||
                        undefined
                      }
                      alt=""
                      className="h-14 w-[4.5rem] shrink-0 rounded-md object-cover ring-1 ring-black/5"
                      style={{ objectFit: "cover" }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#111827]">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-[#6b7280]">
                        {[
                          money(p.constructionCost),
                          p.completionYear,
                          p.typology
                            ? `${p.typology.charAt(0).toUpperCase()}${p.typology.slice(1)} facility`
                            : p.ownerClient,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <ProjectEvidence p={p} />
                      <span className="mt-1 inline-flex rounded-full bg-[#e6f6ec] px-1.5 py-0.5 text-[10px] font-medium text-[#0d6b3a]">
                        Relevant experience
                      </span>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#9ca3af]" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : people.length === 0 ? (
        <p className="mt-3 text-[13px] text-[#6b7280]">
          No personnel matches yet.{" "}
          <Link href={peopleHref} className="text-[#12382d] underline">
            Open personnel tab
          </Link>
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {visiblePeople.map((p) => (
            <li key={p.id}>
              <div className="flex items-start gap-3 rounded-lg border border-[#eef0ee] p-2.5">
                {canSelectForSf330 ? (
                  <input
                    type="checkbox"
                    className="mt-3 h-4 w-4 accent-[#12382d]"
                    checked={selectedPeople.has(p.id)}
                    onChange={(e) =>
                      setSelectedPeople(
                        toggle(selectedPeople, p.id, e.target.checked),
                      )
                    }
                    aria-label={`Include ${p.fullName} in SF 330 draft`}
                  />
                ) : null}
                <Link
                  href={`/people/${p.id}`}
                  className="flex min-w-0 flex-1 items-start gap-3 hover:opacity-95"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.photoUrl || "/demo/people/jordan-blake.jpg"}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#111827]">
                      {p.fullName}
                    </p>
                    <PersonEvidence p={p} />
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#9ca3af]" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {tab === "projects" && visibleProjects.length > 0 ? (
        <p className="mt-2 text-[10px] text-[#9ca3af]">
          Illustrative photographic references, not verified photographs of the
          named projects.
        </p>
      ) : null}

      {canSelectForSf330 && createSf330 ? (
        <form action={createSf330} className="mt-3 flex flex-wrap items-center gap-2">
          {Array.from(selectedProjects).map((id) => (
            <input key={`p-${id}`} type="hidden" name="projectId" value={id} />
          ))}
          {Array.from(selectedPeople).map((id) => (
            <input key={`e-${id}`} type="hidden" name="employeeId" value={id} />
          ))}
          <Button type="submit" size="sm">
            Add selected to SF 330 draft
          </Button>
          <span className="text-[11px] text-[#6b7280]">
            {selectedProjects.size} project
            {selectedProjects.size === 1 ? "" : "s"}, {selectedPeople.size}{" "}
            person{selectedPeople.size === 1 ? "" : "nel"} selected
          </span>
        </form>
      ) : null}

      {applicationId ? (
        <p className="mt-3 text-[11px] text-[#6b7280]">
          SF 330 draft already exists —{" "}
          <Link
            href={`/packages/${applicationId}`}
            className="text-[#12382d] underline"
          >
            open package
          </Link>{" "}
          to adjust Sections E/F.
        </p>
      ) : null}
    </div>
  );
}
