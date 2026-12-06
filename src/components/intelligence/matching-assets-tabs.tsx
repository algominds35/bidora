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
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `$${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function facilityLabel(typology: string | null | undefined): string | null {
  if (!typology) return null;
  const key = typology.toLowerCase();
  const map: Record<string, string> = {
    healthcare: "Healthcare facility",
    education: "Educational facility",
    civic: "Municipal facility",
    justice: "Justice facility",
    laboratory: "Laboratory facility",
    housing: "Housing facility",
    aviation: "Aviation facility",
    utilities: "Utilities facility",
    cultural: "Cultural facility",
  };
  return (
    map[key] ||
    `${typology.charAt(0).toUpperCase()}${typology.slice(1)} facility`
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
      {hits.slice(0, 2).map((h) => (
        <p key={h} className="text-[11px] leading-snug text-[#4b5563]">
          {h}
        </p>
      ))}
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
  /** Compact rows match the demo mockup (photo + title + meta). */
  projectLayout = "compact",
}: {
  projects: MatchingProject[];
  people: MatchingPerson[];
  projectsHref: string;
  peopleHref: string;
  opportunityId?: string;
  sf330Ok?: boolean;
  applicationId?: string | null;
  initialTab?: "projects" | "people";
  projectLayout?: "compact" | "detailed";
}) {
  const [tab, setTab] = useState<"projects" | "people">(initialTab);
  const orderedProjects = useMemo(() => {
    if (projectLayout !== "compact") return projects;
    // Prefer the three demonstration references from the product mockup when present.
    const pin = [
      "mountain view va outpatient clinic expansion",
      "front range community college stem building",
      "city of boulder civic campus renovation",
    ];
    const preferred: MatchingProject[] = [];
    const rest: MatchingProject[] = [];
    for (const name of pin) {
      const hit = projects.find((p) => p.name.toLowerCase() === name);
      if (hit) preferred.push(hit);
    }
    for (const p of projects) {
      if (!preferred.some((x) => x.id === p.id)) rest.push(p);
    }
    return [...preferred, ...rest];
  }, [projects, projectLayout]);
  const visibleProjects =
    projectLayout === "compact"
      ? orderedProjects.slice(0, 3)
      : orderedProjects.slice(0, 8);
  const visiblePeople = people.slice(0, projectLayout === "compact" ? 3 : 8);
  const defaultProjects = useMemo(
    () => new Set(visibleProjects.map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids only
    [projects, projectLayout],
  );
  const defaultPeople = useMemo(
    () => new Set(visiblePeople.map((p) => p.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids only
    [people, projectLayout],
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
          <ul className="mt-1 divide-y divide-[#eceff1]">
            {visibleProjects.map((p) => {
              const cover = resolveDemoProjectCoverUrl(p.name, p.coverImageUrl);
              const meta = [
                money(p.constructionCost),
                p.completionYear,
                facilityLabel(p.typology) || p.ownerClient,
              ]
                .filter(Boolean)
                .join(" · ");
              const why =
                p.hitDetails?.[0] ||
                (p.explanation ? p.explanation.split(".")[0] : null);

              return (
                <li key={p.id} className="py-3 first:pt-3">
                  <div className="flex items-center gap-3">
                    {canSelectForSf330 ? (
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-[#12382d]"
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
                      className="flex min-w-0 flex-1 items-center gap-3 hover:opacity-95"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cover || undefined}
                        alt=""
                        className="h-[3.25rem] w-[4.75rem] shrink-0 rounded-[10px] object-cover bg-[#eef1ef]"
                        style={{ objectFit: "cover" }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold leading-snug text-[#111827]">
                          {p.name}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[#6b7280]">
                          {meta}
                        </p>
                        {projectLayout === "detailed" && why ? (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4b5563]">
                            {why}
                            {p.isSynthetic ? " · Synthetic demo data" : ""}
                          </p>
                        ) : null}
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#c4c9c6]" />
                    </Link>
                  </div>
                </li>
              );
            })}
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
        <ul className="mt-1 divide-y divide-[#eceff1]">
          {visiblePeople.map((p) => (
            <li key={p.id} className="py-3">
              <div className="flex items-start gap-3">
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
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#c4c9c6]" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {tab === "projects" && visibleProjects.length > 0 ? (
        <p className="mt-1 text-[11px] leading-snug text-[#9ca3af]">
          Illustrative photographic references, not verified photographs of the
          named projects.
        </p>
      ) : null}

      {canSelectForSf330 && createSf330 ? (
        <form
          action={createSf330}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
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
