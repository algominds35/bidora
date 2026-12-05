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

  return (
    <header className="flex h-12 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--forest)] text-[11px] font-semibold text-white">
          B
        </span>
        <span className="truncate font-medium text-[var(--charcoal)]">
          {session.fullName}
        </span>
        <span className="text-[var(--border)]">/</span>
        <span className="truncate text-[var(--muted)]">{session.orgName}</span>
        {status.authMode === "local" ? (
          <Badge variant="outline" className="hidden sm:inline-flex">
            Local Dev Auth
          </Badge>
        ) : (
          <Badge variant="mint" className="hidden sm:inline-flex">
            Supabase Auth
          </Badge>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {session.orgId ? (
          <Link href="/notifications">
            <Button type="button" variant="ghost" size="sm">
              <Bell size={14} />
              Alerts
              {unread > 0 ? (
                <Badge variant="mint">{unread}</Badge>
              ) : null}
            </Button>
          </Link>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut size={14} />
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
