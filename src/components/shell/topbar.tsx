import Link from "next/link";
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
    <header className="flex h-14 items-center justify-between border-b border-[var(--forest)]/10 bg-white/70 px-5 backdrop-blur">
      <div className="flex items-center gap-3">
        <p className="text-sm text-[var(--charcoal)]/70">
          Signed in as{" "}
          <span className="font-medium text-[var(--charcoal)]">
            {session.fullName}
          </span>
        </p>
        {status.authMode === "local" ? (
          <Badge variant="outline">Local Dev Auth</Badge>
        ) : (
          <Badge variant="mint">Supabase Auth</Badge>
        )}
      </div>
      <div className="flex items-center gap-2">
        {session.orgId ? (
          <Link href="/notifications">
            <Button type="button" variant="ghost" size="sm">
              Alerts
              {unread > 0 ? (
                <Badge variant="mint" className="ml-1">
                  {unread}
                </Badge>
              ) : null}
            </Button>
          </Link>
        ) : null}
        <form action={signOut}>
          <Button type="submit" variant="ghost" size="sm">
            Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}
