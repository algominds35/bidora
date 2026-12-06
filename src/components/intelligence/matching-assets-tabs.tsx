"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";

type Project = {
  id: string;
  name: string;
  score: number;
  explanation: string;
  coverImageUrl: string | null;
  constructionCost: number | null;
  completionYear: number | null;
  ownerClient: string | null;
};

type Person = {
  id: string;
  fullName: string;
  title: string | null;
  score: number;
  explanation: string;
  photoUrl: string | null;
  yearsExperience: number | null;
};

function money(n: number | null) {
  if (n == null) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

export function MatchingAssetsTabs({
  projects,
  people,
  projectsHref,
  peopleHref,
}: {
  projects: Project[];
  people: Person[];
  projectsHref: string;
  peopleHref: string;
}) {
  const [tab, setTab] = useState<"projects" | "people">("projects");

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
          Recommended Projects ({projects.length})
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
          Recommended Personnel ({people.length})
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
            {projects.slice(0, 3).map((p) => (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className="flex items-start gap-3 rounded-lg border border-[#eef0ee] p-2.5 hover:bg-[#fafafa]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.coverImageUrl || "/demo/projects/civic-campus.svg"}
                    alt=""
                    className="h-12 w-14 rounded object-cover ring-1 ring-black/5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[#111827]">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-[#6b7280]">
                      {[
                        money(p.constructionCost),
                        p.completionYear,
                        p.ownerClient,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <span className="mt-1 inline-flex rounded-full bg-[#e6f6ec] px-1.5 py-0.5 text-[10px] font-medium text-[#0d6b3a]">
                      Relevant experience
                    </span>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#9ca3af]" />
                </Link>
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
          {people.slice(0, 3).map((p) => (
            <li key={p.id}>
              <Link
                href={`/people/${p.id}`}
                className="flex items-center gap-3 rounded-lg border border-[#eef0ee] p-2.5 hover:bg-[#fafafa]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.photoUrl || "/demo/people/jordan-blake.svg"}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#111827]">
                    {p.fullName}
                  </p>
                  <p className="text-[11px] text-[#6b7280]">
                    {[
                      p.title,
                      p.yearsExperience != null
                        ? `${p.yearsExperience} yrs`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#9ca3af]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
