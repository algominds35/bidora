import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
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
    <header className="flex h-12 min-w-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
      <div className="min-w-0 truncate text-[13px]">
        <span className="font-medium text-[var(--charcoal)]">
          {session.orgName || "Bidora"}
        </span>
        <span className="mx-1.5 text-[var(--border)]">·</span>
        <span className="text-[var(--muted)]">{session.fullName}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {status.authMode === "local" ? (
          <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
            Local Dev Auth
          </Badge>
        ) : null}
        {session.orgId ? (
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
