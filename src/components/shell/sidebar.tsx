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

export function AppSidebar({
  orgName,
  isDemo,
  role,
}: {
  orgName: string;
  isDemo: boolean;
  role: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "relative flex h-full flex-col border-r border-[var(--forest)]/10 bg-[var(--forest)] text-[var(--cloud)] transition-[width] duration-300 ease-out",
        collapsed ? "w-[72px]" : "w-60",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-4 py-5">
        <Link href="/overview" className="min-w-0">
          <div
            className={cn(
              "font-[family-name:var(--font-display)] font-semibold tracking-tight transition-opacity",
              collapsed ? "text-center text-sm" : "text-xl",
            )}
          >
            {collapsed ? "B" : BRAND.name}
          </div>
          {!collapsed ? (
            <p className="truncate text-[11px] text-[var(--mint)]/90">
              {BRAND.tagline}
            </p>
          ) : null}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((v) => !v)}
          className="rounded-md p-1.5 text-[var(--cloud)]/70 hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-2" aria-label="Primary">
        {APP_NAV.map((item) => {
          const Icon = ICONS[item.icon];
          const active =
            item.href === "/opportunities"
              ? pathname === "/opportunities" ||
                (/^\/opportunities\/[^/]+$/.test(pathname) &&
                  !pathname.startsWith("/opportunities/discover") &&
                  !pathname.startsWith("/opportunities/profiles") &&
                  !pathname.startsWith("/opportunities/new"))
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-[var(--mint)] text-[var(--forest)]"
                  : "text-[var(--cloud)]/80 hover:bg-white/10 hover:text-white",
                collapsed && "justify-center px-2",
              )}
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed ? <span>{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        {!collapsed ? (
          <div className="space-y-2">
            <p className="truncate text-xs font-medium text-white">{orgName}</p>
            <div className="flex flex-wrap gap-1">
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
            <span className="h-2 w-2 rounded-full bg-[var(--mint)]" />
          </div>
        )}
      </div>
    </aside>
  );
}
