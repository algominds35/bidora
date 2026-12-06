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

/**
 * Landing-hero product visualization.
 * Fixed 1600×900 desktop composition, scaled via SVG viewBox so the
 * dashboard never reflows into narrow columns.
 */
export function HeroProductPreview() {
  return (
    <div
      className="hero-product-stage"
      role="img"
      aria-label="Bidora Opportunity Analysis demonstration — sample data"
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
              className="flex overflow-hidden bg-white text-[#1a1f1c]"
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

      <div className="flex min-w-0 flex-1 flex-col bg-[#f7f8f7] px-7 py-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="whitespace-nowrap text-[15px] text-[#8a918c]">
            Discover <span className="mx-1.5 text-[#c4c9c6]">›</span>
            Opportunity Analysis
          </p>
          <span className="whitespace-nowrap rounded border border-[#e5e7eb] bg-white px-2.5 py-1 text-[12px] font-medium uppercase tracking-wide text-[#6b7280]">
            Demonstration data
          </span>
        </div>

        <h3 className="whitespace-nowrap text-[32px] font-semibold tracking-tight text-[#0f1410]">
          Naval Air Station Jacksonville – Engineering Services
        </h3>

        <div className="mt-3.5 flex flex-nowrap gap-2.5">
          <MetaChip>
            <UsFlag className="h-[12px] w-[17px]" />
            SAM.gov
          </MetaChip>
          <MetaChip>Solicitation: N69450-26-R-0012</MetaChip>
          <MetaChip>
            <Building2 className="h-4 w-4 text-[#6b7280]" />
            Agency: U.S. Navy
          </MetaChip>
          <MetaChip>
            <Calendar className="h-4 w-4 text-[#6b7280]" />
            Due: Feb 20, 2026
          </MetaChip>
          <MetaChip>A/E Services</MetaChip>
        </div>

        <div className="mt-5 flex flex-nowrap gap-9 border-b border-[#e5e7eb] text-[16px]">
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
                  ? "whitespace-nowrap border-b-[3px] border-[#002E1C] pb-3 font-semibold text-[#002E1C]"
                  : "whitespace-nowrap pb-3 text-[#6b7280]"
              }
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-4 grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-3.5">
          <Panel title="Qualification Fit">
            <div className="flex h-full items-center gap-5">
              <FitRing value={92} />
              <div className="min-w-0">
                <span className="inline-flex whitespace-nowrap rounded-full bg-[#e6f6ec] px-2.5 py-1 text-[14px] font-semibold text-[#0d6b3a]">
                  Strong Fit
                </span>
                <ul className="mt-4 space-y-3 text-[16px] text-[#374151]">
                  <CheckLine>Meets key qualifications</CheckLine>
                  <CheckLine>Relevant project experience</CheckLine>
                  <CheckLine>Qualified personnel available</CheckLine>
                </ul>
              </div>
            </div>
          </Panel>

          <Panel title="Mandatory Requirements">
            <ul className="flex h-full flex-col justify-center space-y-3.5 text-[16px]">
              <CheckLine>Active professional licenses</CheckLine>
              <CheckLine>Minimum 5 years A/E experience</CheckLine>
              <CheckLine>Relevant project experience (3)</CheckLine>
              <li className="flex items-center gap-2.5 whitespace-nowrap rounded bg-[#fff8e8] px-3 py-2.5 text-[#7a4d00]">
                <CircleAlert className="h-5 w-5 shrink-0 text-[#d97706]" />
                <span className="font-medium">Updated insurance certificate</span>
              </li>
            </ul>
          </Panel>

          <Panel title="Next Steps">
            <div className="flex h-full flex-col justify-center space-y-3.5">
              <button
                type="button"
                tabIndex={-1}
                className="flex w-full items-center justify-between rounded-md bg-[#002E1C] px-4 py-3.5 text-left text-[16px] font-semibold text-white"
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
                className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md border border-[#e5e7eb] bg-white px-4 py-3.5 text-left text-[16px] font-medium text-[#1f2937]"
              >
                <Eye className="h-5 w-5 text-[#6b7280]" />
                Review compliance
              </button>
              <button
                type="button"
                tabIndex={-1}
                className="flex w-full items-center gap-2.5 whitespace-nowrap rounded-md border border-[#e5e7eb] bg-white px-4 py-3.5 text-left text-[16px] font-medium text-[#1f2937]"
              >
                <AlertTriangle className="h-5 w-5 text-[#d97706]" />
                Review missing evidence (1)
              </button>
            </div>
          </Panel>

          <Panel title="Recommended Projects (2)">
            <ul className="flex h-full flex-col justify-center space-y-4">
              <ProjectRow
                title="NAS Mayport – Facility Upgrades"
                meta="$4.2M · 2023"
                variant="campus"
              />
              <ProjectRow
                title="NAS Jacksonville – Utilities Design"
                meta="$3.8M · 2022"
                variant="utilities"
              />
            </ul>
          </Panel>

          <Panel title="Recommended Personnel (2)">
            <ul className="flex h-full flex-col justify-center space-y-4">
              <PersonRow
                initials="JD"
                name="John Davis, PE"
                meta="Project Manager · 14 yrs"
                tone="#1a4a38"
              />
              <PersonRow
                initials="SM"
                name="Sarah Miller, PE"
                meta="Civil Engineer · 11 yrs"
                tone="#2a5a48"
              />
            </ul>
          </Panel>

          <Panel title="Missing Evidence / Risks">
            <ul className="flex h-full flex-col justify-center space-y-3.5">
              <li className="rounded bg-[#fff8e8] px-3 py-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d97706]" />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-[16px] font-semibold text-[#7a4d00]">
                      Updated insurance certificate
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[13px] text-[#9a6b20]">
                      Current certificate expires in 14 days
                    </p>
                  </div>
                </div>
              </li>
              <li className="rounded bg-[#eef5fb] px-3 py-3">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#2563eb]" />
                  <div className="min-w-0">
                    <p className="whitespace-nowrap text-[16px] font-semibold text-[#1e3a5f]">
                      Small business designation
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[13px] text-[#3b5a80]">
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
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#e0e3e0] bg-white px-3 py-1.5 text-[14px] text-[#4b5563]">
      {children}
    </span>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-col rounded-md border border-[#e5e7eb] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <p className="mb-3 whitespace-nowrap text-[15px] font-semibold text-[#5b635e]">
        {title}
      </p>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

function CheckLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 whitespace-nowrap text-[#374151]">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e6f6ec] text-[#0d6b3a]">
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

function FitRing({ value }: { value: number }) {
  const r = 48;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - value / 100);
  return (
    <div className="relative h-[124px] w-[124px] shrink-0">
      <svg viewBox="0 0 116 116" className="h-full w-full -rotate-90">
        <circle
          cx="58"
          cy="58"
          r={r}
          fill="none"
          stroke="#e8ebe9"
          strokeWidth="9"
        />
        <circle
          cx="58"
          cy="58"
          r={r}
          fill="none"
          stroke="#22a45a"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[28px] font-semibold tabular-nums text-[#111827]">
        {value}%
      </span>
    </div>
  );
}

function ProjectThumb({ variant }: { variant: "campus" | "utilities" }) {
  if (variant === "campus") {
    return (
      <svg
        viewBox="0 0 56 44"
        className="h-11 w-14 shrink-0 rounded ring-1 ring-black/5"
        aria-hidden
      >
        <defs>
          <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c5d8e8" />
            <stop offset="100%" stopColor="#e8f0e4" />
          </linearGradient>
        </defs>
        <rect width="56" height="44" fill="url(#sky1)" />
        <rect x="5" y="16" width="20" height="22" fill="#5a7a68" />
        <rect x="28" y="12" width="18" height="26" fill="#3d5c4c" />
        <rect x="9" y="21" width="4" height="4" fill="#dce8e0" />
        <rect x="15" y="21" width="4" height="4" fill="#dce8e0" />
        <rect x="9" y="28" width="4" height="4" fill="#dce8e0" />
        <rect x="15" y="28" width="4" height="4" fill="#dce8e0" />
        <rect x="32" y="17" width="4" height="4" fill="#c5d8c8" />
        <rect x="38" y="17" width="4" height="4" fill="#c5d8c8" />
        <rect x="32" y="24" width="4" height="4" fill="#c5d8c8" />
        <rect x="38" y="24" width="4" height="4" fill="#c5d8c8" />
        <ellipse cx="12" cy="14" rx="6" ry="3.5" fill="#7aa87a" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 56 44"
      className="h-11 w-14 shrink-0 rounded ring-1 ring-black/5"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b8c8d4" />
          <stop offset="100%" stopColor="#d4ddd0" />
        </linearGradient>
      </defs>
      <rect width="56" height="44" fill="url(#sky2)" />
      <path
        d="M0 34 L10 26 L20 31 L30 21 L40 29 L56 18 L56 44 L0 44 Z"
        fill="#6a8a78"
      />
      <rect x="8" y="10" width="5" height="24" fill="#4a6470" />
      <rect x="22" y="14" width="4" height="20" fill="#5a7480" />
      <rect x="38" y="8" width="6" height="26" fill="#3f5864" />
      <circle cx="43" cy="12" r="2.5" fill="#e8c96a" opacity="0.85" />
    </svg>
  );
}

function ProjectRow({
  title,
  meta,
  variant,
}: {
  title: string;
  meta: string;
  variant: "campus" | "utilities";
}) {
  return (
    <li className="flex items-center gap-3">
      <ProjectThumb variant={variant} />
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[16px] font-semibold text-[#111827]">
          {title}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[13px] text-[#6b7280]">
          {meta}
        </p>
        <span className="mt-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#e6f6ec] px-2 py-0.5 text-[12px] font-medium text-[#0d6b3a]">
          <Check className="h-3 w-3" strokeWidth={3} />
          Relevant Experience
        </span>
      </div>
    </li>
  );
}

function PersonRow({
  initials,
  name,
  meta,
  tone,
}: {
  initials: string;
  name: string;
  meta: string;
  tone: string;
}) {
  return (
    <li className="flex items-center gap-3">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white shadow-sm ring-2 ring-white"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${tone}cc, ${tone})`,
        }}
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="whitespace-nowrap text-[16px] font-semibold text-[#111827]">
          {name}
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[13px] text-[#6b7280]">
          {meta}
        </p>
      </div>
    </li>
  );
}
