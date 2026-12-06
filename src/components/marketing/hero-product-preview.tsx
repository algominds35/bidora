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

/**
 * Authoritative landing-hero product visualization.
 * Crisp HTML/CSS recreation of the approved Opportunity Analysis reference —
 * one unified software window, nearly front-facing. Demo data is labeled.
 */
export function HeroProductPreview() {
  return (
    <div
      className="hero-product-stage w-full"
      role="img"
      aria-label="Bidora Opportunity Analysis demonstration — sample data"
    >
      <div className="hero-product-window overflow-hidden rounded-[8px] border border-[#cfd5d1] bg-white shadow-[0_32px_64px_-20px_rgba(0,20,12,0.55)]">
        <div className="flex min-h-[520px] text-[12px] leading-snug text-[#1a1f1c]">
          {/* Sidebar — dark forest green */}
          <aside className="flex w-[152px] shrink-0 flex-col bg-[#002E1C] px-2.5 py-3.5 text-white">
            <div className="mb-5 px-2.5 pt-0.5 font-display text-[16px] font-semibold tracking-tight">
              Bidora
            </div>
            <nav className="flex flex-1 flex-col gap-0.5" aria-hidden>
              <SideItem icon={Home} label="Overview" />
              <SideItem icon={Search} label="Discover" active />
              <SideItem icon={Layers} label="Pipeline" />
              <SideItem icon={Brain} label="Intelligence" />
              <SideItem icon={FolderKanban} label="Projects" />
              <SideItem icon={User} label="People" />
              <SideItem icon={FileStack} label="Packages" />
              <div className="mt-auto pt-4">
                <SideItem icon={Settings} label="Settings" />
              </div>
            </nav>
          </aside>

          {/* Main workspace */}
          <div className="min-w-0 flex-1 bg-[#f7f8f7] p-4 sm:p-5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[11px] text-[#8a918c]">
                Discover <span className="mx-1 text-[#c4c9c6]">›</span>{" "}
                Opportunity Analysis
              </p>
              <span className="rounded border border-[#e5e7eb] bg-white px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-[#6b7280]">
                Demonstration data
              </span>
            </div>

            <h3 className="text-[15px] font-semibold tracking-tight text-[#0f1410] sm:text-[17px]">
              Naval Air Station Jacksonville – Engineering Services
            </h3>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <MetaChip>
                <UsFlag className="h-[9px] w-[13px]" />
                SAM.gov
              </MetaChip>
              <MetaChip>Solicitation: N69450-26-R-0012</MetaChip>
              <MetaChip>
                <Building2 className="h-3 w-3 text-[#6b7280]" />
                Agency: U.S. Navy
              </MetaChip>
              <MetaChip>
                <Calendar className="h-3 w-3 text-[#6b7280]" />
                Due: Feb 20, 2026
              </MetaChip>
              <MetaChip>A/E Services</MetaChip>
            </div>

            <div className="mt-3.5 flex gap-5 border-b border-[#e5e7eb] text-[11.5px]">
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
                      ? "border-b-[2.5px] border-[#002E1C] pb-2.5 font-semibold text-[#002E1C]"
                      : "pb-2.5 text-[#6b7280]"
                  }
                >
                  {label}
                </span>
              ))}
            </div>

            {/* Six-panel grid */}
            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Panel title="Qualification Fit">
                <div className="flex items-start gap-2.5">
                  <FitRing value={92} />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <span className="inline-flex whitespace-nowrap rounded-full bg-[#e6f6ec] px-2 py-0.5 text-[10px] font-semibold text-[#0d6b3a]">
                      Strong Fit
                    </span>
                    <ul className="mt-2 space-y-1 text-[10px] leading-snug text-[#374151]">
                      <CheckLine>Meets key qualifications</CheckLine>
                      <CheckLine>Relevant project experience</CheckLine>
                      <CheckLine>Qualified personnel available</CheckLine>
                    </ul>
                  </div>
                </div>
              </Panel>

              <Panel title="Mandatory Requirements">
                <ul className="space-y-1.5 text-[10.5px]">
                  <CheckLine>Active professional licenses</CheckLine>
                  <CheckLine>Minimum 5 years A/E experience</CheckLine>
                  <CheckLine>Relevant project experience (3)</CheckLine>
                  <li className="flex items-start gap-1.5 rounded bg-[#fff8e8] px-1.5 py-1.5 text-[#7a4d00]">
                    <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d97706]" />
                    <span className="font-medium">
                      Updated insurance certificate
                    </span>
                  </li>
                </ul>
              </Panel>

              <Panel title="Next Steps">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    tabIndex={-1}
                    className="flex w-full items-center justify-between rounded-md bg-[#002E1C] px-2.5 py-2 text-left text-[11px] font-semibold text-white"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5" />
                      Prepare SF 330
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="flex w-full items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#1f2937]"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#6b7280]" />
                    Review compliance
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="flex w-full items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#1f2937]"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-[#d97706]" />
                    Review missing evidence (1)
                  </button>
                </div>
              </Panel>

              <Panel title="Recommended Projects (2)">
                <ul className="space-y-2.5">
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
                <ul className="space-y-2.5">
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
                <ul className="space-y-2">
                  <li className="rounded bg-[#fff8e8] px-2 py-1.5">
                    <div className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d97706]" />
                      <div>
                        <p className="text-[10.5px] font-semibold text-[#7a4d00]">
                          Updated insurance certificate
                        </p>
                        <p className="text-[10px] text-[#9a6b20]">
                          Current certificate expires in 14 days
                        </p>
                      </div>
                    </div>
                  </li>
                  <li className="rounded bg-[#eef5fb] px-2 py-1.5">
                    <div className="flex items-start gap-1.5">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                      <div>
                        <p className="text-[10.5px] font-semibold text-[#1e3a5f]">
                          Small business designation
                        </p>
                        <p className="text-[10px] text-[#3b5a80]">
                          Not required, but may provide advantage
                        </p>
                      </div>
                    </div>
                  </li>
                </ul>
              </Panel>
            </div>
          </div>
        </div>
      </div>
    </div>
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
      className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] ${
        active ? "bg-[#1a4a35] font-medium text-white" : "text-white/80"
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
      <span>{label}</span>
    </div>
  );
}

function MetaChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#e0e3e0] bg-white px-2 py-0.5 text-[10px] text-[#4b5563]">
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
    <div className="rounded-md border border-[#e5e7eb] bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <p className="mb-2.5 text-[11px] font-semibold text-[#5b635e]">{title}</p>
      {children}
    </div>
  );
}

function CheckLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-1.5 text-[#374151]">
      <span className="mt-0.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#e6f6ec] text-[#0d6b3a]">
        <Check className="h-2.5 w-2.5" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

function FitRing({ value }: { value: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - value / 100);
  return (
    <div className="relative h-[62px] w-[62px] shrink-0">
      <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="#e8ebe9"
          strokeWidth="5.5"
        />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="#22a45a"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold tabular-nums text-[#111827]">
        {value}%
      </span>
    </div>
  );
}

function ProjectThumb({ variant }: { variant: "campus" | "utilities" }) {
  if (variant === "campus") {
    return (
      <svg
        viewBox="0 0 44 36"
        className="h-9 w-11 shrink-0 rounded ring-1 ring-black/5"
        aria-hidden
      >
        <defs>
          <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c5d8e8" />
            <stop offset="100%" stopColor="#e8f0e4" />
          </linearGradient>
        </defs>
        <rect width="44" height="36" fill="url(#sky1)" />
        <rect x="4" y="14" width="16" height="18" fill="#5a7a68" />
        <rect x="22" y="10" width="14" height="22" fill="#3d5c4c" />
        <rect x="7" y="18" width="3" height="3" fill="#dce8e0" />
        <rect x="12" y="18" width="3" height="3" fill="#dce8e0" />
        <rect x="7" y="24" width="3" height="3" fill="#dce8e0" />
        <rect x="12" y="24" width="3" height="3" fill="#dce8e0" />
        <rect x="25" y="14" width="3" height="3" fill="#c5d8c8" />
        <rect x="30" y="14" width="3" height="3" fill="#c5d8c8" />
        <rect x="25" y="20" width="3" height="3" fill="#c5d8c8" />
        <rect x="30" y="20" width="3" height="3" fill="#c5d8c8" />
        <ellipse cx="10" cy="12" rx="5" ry="3" fill="#7aa87a" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 44 36"
      className="h-9 w-11 shrink-0 rounded ring-1 ring-black/5"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b8c8d4" />
          <stop offset="100%" stopColor="#d4ddd0" />
        </linearGradient>
      </defs>
      <rect width="44" height="36" fill="url(#sky2)" />
      <path
        d="M0 28 L8 22 L16 26 L24 18 L32 24 L44 16 L44 36 L0 36 Z"
        fill="#6a8a78"
      />
      <rect x="6" y="8" width="4" height="20" fill="#4a6470" />
      <rect x="18" y="12" width="3" height="16" fill="#5a7480" />
      <rect x="30" y="6" width="5" height="22" fill="#3f5864" />
      <circle cx="34" cy="10" r="2" fill="#e8c96a" opacity="0.85" />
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
    <li className="flex items-start gap-2.5">
      <ProjectThumb variant={variant} />
      <div className="min-w-0">
        <p className="text-[10.5px] font-semibold leading-snug text-[#111827]">
          {title}
        </p>
        <p className="text-[10px] text-[#6b7280]">{meta}</p>
        <span className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-[#e6f6ec] px-1.5 py-0.5 text-[9px] font-medium text-[#0d6b3a]">
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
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
    <li className="flex items-center gap-2.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-white shadow-sm"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${tone}cc, ${tone})`,
        }}
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="text-[10.5px] font-semibold text-[#111827]">{name}</p>
        <p className="text-[10px] text-[#6b7280]">{meta}</p>
      </div>
    </li>
  );
}
