"use client";

import { useActionState } from "react";
import {
  inviteTeamMember,
  updateMemberRole,
  type ActionState,
} from "@/lib/admin/actions";
import { updateStageLabel } from "@/lib/collaboration/actions";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = {};

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteTeamMember, initial);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
      <div className="space-y-1">
        <Label htmlFor="email">Invite email</Label>
        <Input id="email" name="email" type="email" required placeholder="colleague@firm.com" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="role">Role</Label>
        <select
          id="role"
          name="role"
          defaultValue="contributor"
          className="h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 text-sm"
        >
          {ROLES.filter((r) => r !== "owner").map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Inviting…" : "Send invite"}
        </Button>
      </div>
      {state.message ? (
        <p className="sm:col-span-3 text-sm text-[var(--forest)]">{state.message}</p>
      ) : null}
      {state.error ? (
        <p className="sm:col-span-3 text-sm text-red-700">{state.error}</p>
      ) : null}
    </form>
  );
}

export function RoleForm({
  memberId,
  currentRole,
}: {
  memberId: string;
  currentRole: string;
}) {
  const [state, action, pending] = useActionState(updateMemberRole, initial);
  if (currentRole === "owner") {
    return <span className="text-xs text-[var(--charcoal)]/50">Owner</span>;
  }
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="memberId" value={memberId} />
      <select
        name="role"
        defaultValue={currentRole}
        className="h-8 rounded-md border border-[var(--forest)]/15 bg-white px-2 text-xs"
      >
        {ROLES.filter((r) => r !== "owner").map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r as Role]}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" variant="ghost" disabled={pending}>
        Update
      </Button>
      {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
    </form>
  );
}

export function StageLabelForm({
  stageId,
  label,
  stageKey,
}: {
  stageId: string;
  label: string;
  stageKey: string;
}) {
  const [state, action, pending] = useActionState(updateStageLabel, initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="stageId" value={stageId} />
      <span className="w-24 text-xs text-[var(--charcoal)]/50">{stageKey}</span>
      <Input name="label" defaultValue={label} className="h-8 max-w-xs" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Save
      </Button>
      {state.message ? (
        <span className="text-xs text-[var(--forest)]">{state.message}</span>
      ) : null}
    </form>
  );
}
