import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  Brain,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  CircleAlert,
  Eye,
  FileStack,
  FileText,
  FolderKanban,
  Home,
  Info,
  Layers,
  Search,
  Settings,
  User,
} from "lucide-react";
import { UsFlag } from "@/components/ui/us-flag";

const CANVAS_W = 1600;
const CANVAS_H = 900;
/** ~14% of 1600 */
const SIDEBAR_W = 224;

/** Local photographic assets reused from the Northridge demo library. */
const HERO_PROJECT_PHOTOS = {
  mayport: "/images/demo-projects/fort-carson-barracks.jpg",
  jacksonville: "/images/demo-projects/nas-jacksonville-utilities.jpg",
} as const;

const HERO_PERSON_PHOTOS = {
  taylor: "/demo/people/taylor-brooks.jpg",
  riley: "/demo/people/riley-chen.jpg",
} as const;

/**
 * Landing-hero product visualization (public marketing homepage only).
 * Fixed 1600×900 desktop composition, scaled via SVG viewBox so the
 * dashboard never reflows into narrow columns.
 */
export function HeroProductPreview() {
  return (
    <div
      className="hero-product-stage"
      role="img"
      aria-label="Bidora Opportunity Analysis demonstration — sample data with illustrative project photographs and personnel headshots"
    >
      <div className="hero-product-window">
        <svg
          viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid meet"
          className="block h-full w-full"
        >
          <foreignObject width={CANVAS_W} height={CANVAS_H}>
            <div
              // xhtml root required inside foreignObject
              {...{ xmlns: "http://www.w3.org/1999/xhtml" }}
              className="flex overflow-hidden bg-white text-[#0f1410]"
              style={{ width: CANVAS_W, height: CANVAS_H }}
            >
              <DashboardCanvas />
            </div>
          </foreignObject>
        </svg>
      </div>
    </div>
  );
}

function DashboardCanvas() {
  return (
    <>
      <aside
        className="flex shrink-0 flex-col bg-[#002E1C] px-3.5 py-5 text-white"
        style={{ width: SIDEBAR_W }}
      >
        <div className="mb-7 px-3 pt-1 font-display text-[24px] font-semibold tracking-tight">
          Bidora
        </div>
        <nav className="flex flex-1 flex-col gap-1.5" aria-hidden>
          <SideItem icon={Home} label="Overview" />
          <SideItem icon={Search} label="Discover" active />
          <SideItem icon={Layers} label="Pipeline" />
          <SideItem icon={Brain} label="Intelligence" />
          <SideItem icon={FolderKanban} label="Projects" />
          <SideItem icon={User} label="People" />
          <SideItem icon={FileStack} label="Packages" />
          <div className="mt-auto pt-6">
            <SideItem icon={Settings} label="Settings" />
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[#f3f5f3] px-6 py-4">
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <p className="whitespace-nowrap text-[14px] font-medium text-[#5b635e]">
            Discover <span className="mx-1.5 text-[#c4c9c6]">›</span>
            Opportunity Analysis
          </p>
          <span className="whitespace-nowrap rounded border border-[#d7ddd8] bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#3f4742]">
            Demonstration data · Illustrative photos
          </span>
        </div>

        <h3 className="whitespace-nowrap text-[30px] font-semibold tracking-tight text-[#0a0f0c]">
          Naval Air Station Jacksonville – Engineering Services
        </h3>

        <div className="mt-2.5 flex flex-nowrap gap-2">
          <MetaChip>
            <UsFlag className="h-[12px] w-[17px]" />
            SAM.gov
          </MetaChip>
          <MetaChip>Solicitation: N69450-26-R-0012</MetaChip>
          <MetaChip>
            <Building2 className="h-4 w-4 text-[#4b5563]" />
            Agency: U.S. Navy
          </MetaChip>
          <MetaChip>
            <Calendar className="h-4 w-4 text-[#4b5563]" />
            Due: Feb 20, 2026
          </MetaChip>
          <MetaChip>A/E Services</MetaChip>
        </div>

        <div className="mt-3.5 flex flex-nowrap gap-9 border-b border-[#d7ddd8] text-[15px]">
          {[
            ["Analysis", true],
            ["Requirements", false],
            ["Matches", false],
            ["SF 330", false],
            ["Compliance", false],
          ].map(([label, active]) => (
            <span
              key={String(label)}
              className={
                active
                  ? "whitespace-nowrap border-b-[3px] border-[#002E1C] pb-2.5 font-semibold text-[#002E1C]"
                  : "whitespace-nowrap pb-2.5 font-medium text-[#5b635e]"
              }
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-3 grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-3">
          <Panel title="Qualification Fit" emphasize>
            <div className="flex h-full items-center gap-4">
              <FitRing value={92} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold uppercase tracking-wide text-[#5b635e]">
                  Library match
                </p>
                <span className="mt-1.5 inline-flex whitespace-nowrap rounded-full bg-[#d8f3e3] px-3 py-1 text-[15px] font-bold text-[#065f32]">
                  Strong Fit
                </span>
                <ul className="mt-3 space-y-2 text-[15px] font-medium text-[#1f2937]">
                  <CheckLine>Meets key qualifications</CheckLine>
                  <CheckLine>Relevant project experience</CheckLine>
                  <CheckLine>Qualified personnel available</CheckLine>
                </ul>
              </div>
            </div>
          </Panel>

          <Panel title="Mandatory Requirements">
            <ul className="flex h-full flex-col justify-center space-y-2.5 text-[15px] font-medium">
              <CheckLine>Active professional licenses</CheckLine>
              <CheckLine>Minimum 5 years A/E experience</CheckLine>
              <CheckLine>Relevant project experience (3)</CheckLine>
              <li className="flex items-center gap-2.5 whitespace-nowrap rounded bg-[#fff4d9] px-2.5 py-2 text-[#6b3f00]">
                <CircleAlert className="h-5 w-5 shrink-0 text-[#d97706]" />
                <span className="font-semibold">Updated insurance certificate</span>
              </li>
            </ul>
          </Panel>

          <Panel title="Next Steps">
            <div className="flex h-full flex-col justify-center space-y-2.5">
              <button
                type="button"
                tabIndex={-1}
                className="flex w-full items-center justify-between rounded-md bg-[#002E1C] px-3.5 py-3 text-left text-[15px] font-semibold text-white"
              >
                <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                  <FileText className="h-5 w-5" />
                  Prepare SF 330
                </span>
                <ChevronRight className="h-5 w-5 opacity-80" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md border border-[#d7ddd8] bg-white px-3.5 py-3 text-left text-[15px] font-semibold text-[#1f2937]"
              >
                <Eye className="h-5 w-5 text-[#4b5563]" />
                Review compliance
              </button>
              <button
                type="button"
                tabIndex={-1}
                className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md border border-[#d7ddd8] bg-white px-3.5 py-3 text-left text-[15px] font-semibold text-[#1f2937]"
              >
                <AlertTriangle className="h-5 w-5 text-[#d97706]" />
                Review missing evidence (1)
              </button>
            </div>
          </Panel>

          <Panel title="Recommended Projects (2)">
            <ul className="flex h-full flex-col justify-center space-y-3">
              <ProjectRow
                title="NAS Mayport – Facility Upgrades"
                meta="$4.2M · 2023 · Military facility"
                photoSrc={HERO_PROJECT_PHOTOS.mayport}
                photoAlt="Illustrative photograph — military facility campus (synthetic demo)"
              />
              <ProjectRow
                title="NAS Jacksonville – Utilities Design"
                meta="$3.8M · 2022 · Utilities / infrastructure"
                photoSrc={HERO_PROJECT_PHOTOS.jacksonville}
                photoAlt="Illustrative photograph — NAS Jacksonville utilities design (synthetic demo)"
              />
            </ul>
            <p className="mt-2 text-[11px] font-medium text-[#6b7280]">
              Illustrative project photographs · synthetic demo library
            </p>
          </Panel>

          <Panel title="Recommended Personnel (2)">
            <ul className="flex h-full flex-col justify-center space-y-3">
              <PersonRow
                name="Taylor Brooks, PE"
                meta="Project Manager · 15 yrs"
                photoSrc={HERO_PERSON_PHOTOS.taylor}
                photoAlt="Illustrative headshot — Taylor Brooks (synthetic demo)"
              />
              <PersonRow
                name="Riley Chen, PE"
                meta="Civil Project Manager · 11 yrs"
                photoSrc={HERO_PERSON_PHOTOS.riley}
                photoAlt="Illustrative headshot — Riley Chen (synthetic demo)"
              />
            </ul>
            <p className="mt-2 text-[11px] font-medium text-[#6b7280]">
              Illustrative personnel photographs · synthetic demo library
            </p>
          </Panel>

          <Panel title="Missing Evidence / Risks">
            <ul className="flex h-full flex-col justify-center space-y-2.5">
              <li className="rounded bg-[#fff4d9] px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d97706]" />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-[15px] font-bold text-[#6b3f00]">
                      Updated insurance certificate
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[13px] font-medium text-[#8a5a12]">
                      Current certificate expires in 14 days
                    </p>
                  </div>
                </div>
              </li>
              <li className="rounded bg-[#e8f1fb] px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#2563eb]" />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-[15px] font-bold text-[#16345c]">
                      Small business designation
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[13px] font-medium text-[#2f4f78]">
                      Not required, but may provide advantage
                    </p>
                  </div>
                </div>
              </li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function SideItem({
  icon: Icon,
  label,
  active = false,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2.5 text-[16px] ${
        active ? "bg-[#1a4a35] font-medium text-white" : "text-white/80"
      }`}
    >
      <Icon className="h-5 w-5 shrink-0" strokeWidth={1.6} />
      <span>{label}</span>
    </div>
  );
}

function MetaChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#d0d5d1] bg-white px-3 py-1.5 text-[13px] font-medium text-[#374151]">
      {children}
    </span>
  );
}

function Panel({
  title,
  children,
  emphasize = false,
}: {
  title: string;
  children: ReactNode;
  emphasize?: boolean;
}) {
  return (
    <div
      className={`flex min-h-0 flex-col rounded-md border bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] ${
        emphasize
          ? "border-[#002E1C]/35 ring-1 ring-[#002E1C]/15"
          : "border-[#d7ddd8]"
      }`}
    >
      <p
        className={`mb-2 whitespace-nowrap text-[13px] font-bold uppercase tracking-wide ${
          emphasize ? "text-[#002E1C]" : "text-[#3f4742]"
        }`}
      >
        {title}
      </p>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

function CheckLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 whitespace-nowrap text-[#1f2937]">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#d8f3e3] text-[#065f32]">
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

function FitRing({ value }: { value: number }) {
  const r = 56;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - value / 100);
  return (
    <div className="relative h-[148px] w-[148px] shrink-0">
      <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="#dce3de"
          strokeWidth="11"
        />
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="#0d8a45"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[34px] font-bold leading-none tabular-nums text-[#0a0f0c]">
          {value}%
        </span>
        <span className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[#3f4742]">
          Fit score
        </span>
      </span>
    </div>
  );
}

function ProjectRow({
  title,
  meta,
  photoSrc,
  photoAlt,
}: {
  title: string;
  meta: string;
  photoSrc: string;
  photoAlt: string;
}) {
  return (
    <li className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoSrc}
        alt={photoAlt}
        width={72}
        height={52}
        className="h-[52px] w-[72px] shrink-0 rounded object-cover ring-1 ring-black/10"
        loading="eager"
        decoding="async"
      />
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[15px] font-bold text-[#0a0f0c]">
          {title}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[12px] font-medium text-[#4b5563]">
          {meta}
        </p>
        <span className="mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#d8f3e3] px-2 py-0.5 text-[11px] font-semibold text-[#065f32]">
          <Check className="h-3 w-3" strokeWidth={3} />
          Relevant Experience
        </span>
      </div>
    </li>
  );
}

function PersonRow({
  name,
  meta,
  photoSrc,
  photoAlt,
}: {
  name: string;
  meta: string;
  photoSrc: string;
  photoAlt: string;
}) {
  return (
    <li className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoSrc}
        alt={photoAlt}
        width={48}
        height={48}
        className="h-12 w-12 shrink-0 rounded-full object-cover shadow-sm ring-2 ring-white"
        loading="eager"
        decoding="async"
      />
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[15px] font-bold text-[#0a0f0c]">
          {name}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[12px] font-medium text-[#4b5563]">
          {meta}
        </p>
      </div>
    </li>
  );
}
