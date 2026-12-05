import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  orgInvites,
  orgMembers,
  orgOffices,
  orgs,
  users,
} from "@/lib/db/schema";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { can } from "@/lib/auth/rbac";
import { ensureDefaultPipelineStages } from "@/lib/collaboration/actions";
import {
  InviteForm,
  RoleForm,
  StageLabelForm,
} from "@/components/admin/team-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const org = db.select().from(orgs).where(eq(orgs.id, session.orgId)).get();
  const offices = db
    .select()
    .from(orgOffices)
    .where(eq(orgOffices.orgId, session.orgId))
    .all();
  const members = db
    .select({
      id: orgMembers.id,
      role: orgMembers.role,
      status: orgMembers.status,
      fullName: users.fullName,
      email: users.email,
    })
    .from(orgMembers)
    .innerJoin(users, eq(users.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, session.orgId))
    .all();

  const invites = db
    .select()
    .from(orgInvites)
    .where(eq(orgInvites.orgId, session.orgId))
    .all();

  const stages = await ensureDefaultPipelineStages(session.orgId);

  let disciplines: string[] = [];
  try {
    disciplines = org?.disciplines ? JSON.parse(org.disciplines) : [];
  } catch {
    disciplines = [];
  }

  const canInvite = can(session.role, "members.invite");

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Team invites, roles, pipeline stages, firm, billing, integrations.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]" href="/settings">
          Team
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/firm">
          Firm
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/onboarding/wizard">
          Assisted onboarding
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/review-queue">
          Review queue
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/billing">
          Billing
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/integrations">
          Integrations
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/core-eight">
          Core Eight
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Firm profile</CardTitle>
            <CardDescription>From onboarding / org record</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-[var(--charcoal)]/55">Name:</span> {org?.name}
            </p>
            <p>
              <span className="text-[var(--charcoal)]/55">Slug:</span> {org?.slug}
            </p>
            <p>
              <span className="text-[var(--charcoal)]/55">UEI:</span>{" "}
              {org?.uei || "Not set"}
            </p>
            <p>
              <span className="text-[var(--charcoal)]/55">Plan:</span>{" "}
              <Badge variant="muted">{org?.planStatus}</Badge>
            </p>
            <p>
              <span className="text-[var(--charcoal)]/55">Disciplines:</span>{" "}
              {disciplines.length ? disciplines.join(", ") : "None yet"}
            </p>
            {org?.isDemo ? <Badge variant="warn">Demo workspace</Badge> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Offices</CardTitle>
            <CardDescription>Multi-office org support</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {offices.length === 0 ? (
              <p className="text-[var(--charcoal)]/55">No offices</p>
            ) : (
              offices.map((o) => (
                <div
                  key={o.id}
                  className="flex justify-between border-b border-[var(--forest)]/8 py-2 last:border-0"
                >
                  <span>
                    {o.name}
                    {o.isHq ? " (HQ)" : ""}
                  </span>
                  <span className="text-[var(--charcoal)]/55">
                    {[o.city, o.state].filter(Boolean).join(", ") || "—"}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Team</CardTitle>
            <CardDescription>Invites + RBAC roles</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {canInvite ? <InviteForm /> : null}
            <ul className="divide-y divide-[var(--forest)]/8">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{m.fullName}</p>
                    <p className="text-xs text-[var(--charcoal)]/55">{m.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="mint">
                      {ROLE_LABELS[m.role as Role] || m.role}
                    </Badge>
                    <Badge variant="outline">{m.status}</Badge>
                    {canInvite ? (
                      <RoleForm memberId={m.id} currentRole={m.role} />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {invites.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-medium">Pending invites</h3>
                <ul className="space-y-2 text-sm">
                  {invites.map((i) => (
                    <li
                      key={i.id}
                      className="flex justify-between rounded-md border border-[var(--forest)]/10 px-3 py-2"
                    >
                      <span>
                        {i.email} · {i.role}
                      </span>
                      <span className="text-xs text-[var(--charcoal)]/50">
                        expires{" "}
                        {new Date(i.expiresAt).toLocaleDateString("en-US", {
                          timeZone: "Europe/Paris",
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pipeline stages</CardTitle>
            <CardDescription>
              Customize labels (keys stay stable for opportunity.stage).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {stages
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((s) => (
                <StageLabelForm
                  key={s.id}
                  stageId={s.id}
                  label={s.label}
                  stageKey={s.stageKey}
                />
              ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
