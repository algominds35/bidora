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
    if (href === "/assistant") {
      return (
        pathname === "/assistant" ||
        pathname.startsWith("/assistant/") ||
        pathname === "/intelligence" ||
        pathname.startsWith("/intelligence/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <aside
      className={cn(
        "relative flex h-full shrink-0 flex-col overflow-hidden bg-[var(--forest)] text-white transition-[width] duration-200",
        collapsed ? "w-[56px]" : "w-[220px]",
      )}
    >
      <div className="flex h-12 items-center justify-between gap-2 border-b border-white/10 px-3">
        <Link href="/overview" className="min-w-0 truncate">
          <span
            className={cn(
              "font-semibold tracking-tight text-white",
              collapsed ? "text-sm" : "text-[15px]",
            )}
          >
            {collapsed ? "B" : BRAND.name}
          </span>
          {!collapsed ? (
            <span className="mt-0.5 block truncate text-[10px] text-[var(--mint)]">
              Government Procurement for A&amp;E Firms
            </span>
          ) : null}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2 py-3">
        <div>
          {!collapsed ? (
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
              Workspace
            </p>
          ) : null}
          <div className="flex flex-col gap-0.5">
            {WORKSPACE.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors",
                    "relative",
                    active
                      ? "bg-white/12 font-medium text-white before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--mint)] before:content-['']"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Icon
                    size={16}
                    className={cn(
                      "shrink-0",
                      active ? "text-[var(--mint)]" : "text-white/55",
                    )}
                  />
                  {!collapsed ? <span>{item.label}</span> : null}
                </Link>
              );
            })}
          </div>
        </div>

        <div>
          {!collapsed ? (
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/40">
              Settings
            </p>
          ) : null}
          <div className="flex flex-col gap-0.5">
            {SETTINGS.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors",
                    active
                      ? "bg-white/12 font-medium text-white before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--mint)] before:content-['']"
                      : "text-white/75 hover:bg-white/10 hover:text-white",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Icon
                    size={16}
                    className={cn(
                      "shrink-0",
                      active ? "text-[var(--mint)]" : "opacity-70",
                    )}
                  />
                  {!collapsed ? <span>{item.label}</span> : null}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="border-t border-white/10 p-2.5">
        {!collapsed ? (
          <div className="rounded-md border border-white/10 bg-white/8 px-2.5 py-2">
            <p className="truncate text-[13px] font-medium text-white">
              {orgName}
            </p>
            <p className="truncate text-[11px] text-white/55">
              {fullName || "Signed in"}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              <Badge variant="mint" className="uppercase">
                {role.replace("_", " ")}
              </Badge>
              {isDemo ? <Badge variant="warn">Demo data</Badge> : null}
            </div>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span className="h-2 w-2 rounded-sm bg-[var(--mint)]" />
          </div>
        )}
      </div>
    </aside>
  );
}
