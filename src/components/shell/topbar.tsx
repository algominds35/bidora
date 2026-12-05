import Link from "next/link";
import { Bell, Compass, LogOut, Search } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import type { SessionPayload } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { integrationStatus } from "@/lib/auth/config";
import { unreadNotificationCount } from "@/lib/notifications/service";

export function Topbar({ session }: { session: SessionPayload }) {
  const status = integrationStatus();
  const unread = session.orgId
    ? unreadNotificationCount(session.orgId, session.userId)
    : 0;
  const initials = session.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <header className="flex h-12 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
      <div className="hidden min-w-[220px] max-w-md flex-1 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--cloud)] px-2.5 py-1.5 text-[13px] text-[var(--muted)] md:flex">
        <Search size={14} />
        <span className="flex-1">Search…</span>
        <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
          ⌘K
        </kbd>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px] md:flex-none">
        <span className="truncate font-medium text-[var(--charcoal)] md:hidden">
          {session.fullName}
        </span>
        {status.authMode === "local" ? (
          <Badge variant="outline" className="hidden lg:inline-flex">
            Local Dev Auth
          </Badge>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {session.orgId ? (
          <>
            <Link href="/opportunities/discover" className="hidden sm:block">
              <Button size="sm" className="gap-1.5">
                <Compass size={14} />
                Discover Opportunities
              </Button>
            </Link>
            <Link href="/notifications" className="relative">
              <Button type="button" variant="ghost" size="icon" aria-label="Alerts">
                <Bell size={16} />
              </Button>
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--mint)] px-1 text-[10px] font-semibold text-[var(--forest)]">
                  {unread}
                </span>
              ) : null}
            </Link>
          </>
        ) : null}
        <span
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--mint)] text-[11px] font-semibold text-[var(--forest)]"
          title={session.fullName}
        >
          {initials || "AR"}
        </span>
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut size={14} />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </form>
      </div>
    </header>
  );
}
