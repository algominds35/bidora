import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  markAllRead,
  markOneRead,
  refreshAmendmentMonitoring,
} from "@/lib/notifications/actions";
import {
  listNotifications,
  unreadNotificationCount,
} from "@/lib/notifications/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { samGovConfigured } from "@/lib/auth/config";

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const rows = listNotifications(session.orgId, session.userId);
  const unread = unreadNotificationCount(session.orgId, session.userId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            In-app alerts for assignments, tasks, invites, and tender amendments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={refreshAmendmentMonitoring}>
            <Button type="submit" variant="secondary">
              Refresh amendment monitoring
            </Button>
          </form>
          <form action={markAllRead}>
            <Button type="submit" variant="outline">
              Mark all read
            </Button>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="mint">{unread} unread</Badge>
        {samGovConfigured() ? (
          <Badge variant="mint">SAM.gov connected — live ingest possible</Badge>
        ) : (
          <Badge variant="warn">
            Amendment hooks use stored events only (SAM.gov not connected)
          </Badge>
        )}
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-sm text-[var(--charcoal)]/55">
            No notifications yet. Assign a task, invite a teammate, or refresh
            amendment monitoring after procedure updates exist.
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-2">
          {rows.map((n) => (
            <Card
              key={n.id}
              className={n.readAt ? "opacity-70" : "border-[var(--mint)]/40"}
            >
              <CardHeader className="flex-row items-start justify-between space-y-0 gap-3">
                <div>
                  <div className="mb-1 flex flex-wrap gap-2">
                    <Badge variant="outline">{n.kind}</Badge>
                    {!n.readAt ? <Badge variant="mint">New</Badge> : null}
                  </div>
                  <CardTitle className="text-base">{n.title}</CardTitle>
                  {n.body ? (
                    <p className="mt-1 text-sm text-[var(--charcoal)]/65">
                      {n.body}
                    </p>
                  ) : null}
                  <p className="mt-1 text-xs text-[var(--charcoal)]/45">
                    {new Date(n.createdAt).toLocaleString("en-US", {
                      timeZone: "Europe/Paris",
                    })}{" "}
                    Europe/Paris
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="text-sm text-[var(--forest)] underline-offset-2 hover:underline"
                    >
                      Open
                    </Link>
                  ) : null}
                  {!n.readAt ? (
                    <form action={markOneRead}>
                      <input type="hidden" name="id" value={n.id} />
                      <Button type="submit" size="sm" variant="ghost">
                        Mark read
                      </Button>
                    </form>
                  ) : null}
                </div>
              </CardHeader>
            </Card>
          ))}
        </ul>
      )}
    </div>
  );
}
