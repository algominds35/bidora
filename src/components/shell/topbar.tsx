import Link from "next/link";
import { Bell, Compass, LogOut } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import type { SessionPayload } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { integrationStatus } from "@/lib/auth/config";
import { unreadNotificationCount } from "@/lib/notifications/service";

export function Topbar({ session }: { session: SessionPayload }) {
  const status = integrationStatus();
  const unread =
    session.orgId
      ? unreadNotificationCount(session.orgId, session.userId)
      : 0;

  return (
    <header className="flex h-14 items-center justify-between gap-3 border-b border-[var(--forest)]/8 bg-white/75 px-5 backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-3">
        <p className="truncate text-sm text-[var(--charcoal)]/60">
          <span className="font-medium text-[var(--charcoal)]">
            {session.fullName}
          </span>
          <span className="mx-2 text-[var(--charcoal)]/25">·</span>
          <span className="truncate">{session.orgName}</span>
        </p>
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

      <div className="flex shrink-0 items-center gap-1.5">
        {session.orgId ? (
          <>
            <Link href="/opportunities/discover" className="hidden md:block">
              <Button type="button" size="sm" className="gap-1.5">
                <Compass size={14} />
                Discover
              </Button>
            </Link>
            <Link href="/notifications">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5">
                <Bell size={14} />
                <span className="hidden sm:inline">Alerts</span>
                {unread > 0 ? (
                  <Badge variant="mint" className="ml-0.5">
                    {unread}
                  </Badge>
                ) : null}
              </Button>
            </Link>
          </>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm" className="gap-1.5">
            <LogOut size={14} />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </form>
      </div>
    </header>
  );
}
