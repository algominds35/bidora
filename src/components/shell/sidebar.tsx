"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  FileStack,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  Search,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { APP_NAV, BRAND } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const ICONS = {
  LayoutDashboard,
  Search,
  Kanban,
  FolderKanban,
  Users,
  FileStack,
  Settings,
  Sparkles,
  Bell,
} as const;

const WORKSPACE = APP_NAV.filter((i) => i.href !== "/settings");
const SETTINGS = APP_NAV.filter((i) => i.href === "/settings");

export function AppSidebar({
  orgName,
  isDemo,
  role,
  fullName,
}: {
  orgName: string;
  isDemo: boolean;
  role: string;
  fullName?: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  function isActive(href: string) {
    if (href === "/opportunities") {
      return (
        pathname === "/opportunities" ||
        (/^\/opportunities\/[^/]+$/.test(pathname) &&
          !pathname.startsWith("/opportunities/discover") &&
          !pathname.startsWith("/opportunities/profiles") &&
          !pathname.startsWith("/opportunities/new"))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function NavLink({
    href,
    label,
    icon,
  }: {
    href: string;
    label: string;
    icon: keyof typeof ICONS;
  }) {
    const Icon = ICONS[icon];
    const active = isActive(href);
    return (
      <Link
        href={href}
        title={label}
        className={cn(
          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200",
          active
            ? "bg-white/12 text-white shadow-[inset_0_0_0_1px_rgba(156,230,184,0.35)]"
            : "text-[var(--cloud)]/72 hover:bg-white/8 hover:text-white",
          collapsed && "justify-center px-2",
        )}
      >
        <Icon
          size={18}
          className={cn(
            "shrink-0 transition-colors",
            active ? "text-[var(--mint)]" : "text-[var(--cloud)]/55 group-hover:text-[var(--mint)]",
          )}
        />
        {!collapsed ? <span className="font-medium">{label}</span> : null}
      </Link>
    );
  }

  return (
    <aside
      className={cn(
        "relative flex h-full flex-col bg-[linear-gradient(180deg,#0c2520_0%,var(--forest)_48%,#0a1f1a_100%)] text-[var(--cloud)] transition-[width] duration-300 ease-out",
        collapsed ? "w-[76px]" : "w-[248px]",
      )}
    >
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute -left-10 top-24 h-40 w-40 rounded-full bg-[var(--mint)]/10 blur-3xl" />
        <div className="absolute bottom-20 right-0 h-32 w-32 rounded-full bg-[var(--mint)]/5 blur-2xl" />
      </div>

      <div className="relative flex items-center justify-between gap-2 px-4 py-5">
        <Link href="/overview" className="min-w-0">
          <div
            className={cn(
              "font-[family-name:var(--font-display)] font-semibold tracking-tight text-white",
              collapsed ? "text-center text-lg" : "text-[1.35rem]",
            )}
          >
            {collapsed ? "B" : BRAND.name}
          </div>
          {!collapsed ? (
            <p className="mt-0.5 truncate text-[11px] text-[var(--mint)]/85">
              {BRAND.tagline}
            </p>
          ) : null}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-lg p-1.5 text-[var(--cloud)]/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="relative flex flex-1 flex-col gap-5 overflow-y-auto px-2.5 pb-3">
        <div>
          {!collapsed ? (
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
              Workspace
            </p>
          ) : null}
          <div className="flex flex-col gap-0.5">
            {WORKSPACE.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
              />
            ))}
          </div>
        </div>

        <div>
          {!collapsed ? (
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
              Settings
            </p>
          ) : null}
          <div className="flex flex-col gap-0.5">
            {SETTINGS.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
              />
            ))}
          </div>
        </div>
      </nav>

      <div className="relative border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="rounded-xl bg-white/6 px-3 py-3">
            <p className="truncate text-sm font-medium text-white">{orgName}</p>
            <p className="mt-0.5 truncate text-[11px] text-white/50">
              {fullName || "Signed in"}
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="mint" className="text-[10px] uppercase">
                {role.replace("_", " ")}
              </Badge>
              {isDemo ? (
                <Badge variant="warn" className="text-[10px]">
                  Demo data
                </Badge>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--mint)]" />
          </div>
        )}
      </div>
    </aside>
  );
}
