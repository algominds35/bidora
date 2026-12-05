"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  action,
  defaults,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaults?: {
    id?: string;
    name?: string;
    keywords?: string;
    disciplines?: string;
    states?: string;
    naics?: string;
    psc?: string;
    setAside?: string;
  };
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-3">
      {defaults?.id ? <input type="hidden" name="id" value={defaults.id} /> : null}
      <div className="space-y-1">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required defaultValue={defaults?.name} placeholder="A/E Colorado federal" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="keywords">Keywords</Label>
        <Input id="keywords" name="keywords" defaultValue={defaults?.keywords} placeholder="architecture SF 330 QBS" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="disciplines">Disciplines (comma)</Label>
        <Input id="disciplines" name="disciplines" defaultValue={defaults?.disciplines} placeholder="architecture, civil" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="states">States</Label>
          <Input id="states" name="states" defaultValue={defaults?.states} placeholder="CO, UT" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="setAside">Set-aside</Label>
          <Input id="setAside" name="setAside" defaultValue={defaults?.setAside} placeholder="Small Business" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="naics">NAICS</Label>
          <Input id="naics" name="naics" defaultValue={defaults?.naics} placeholder="541310" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="psc">PSC</Label>
          <Input id="psc" name="psc" defaultValue={defaults?.psc} placeholder="C211" />
        </div>
      </div>
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.message ? <p className="text-sm text-[var(--forest)]">{state.message}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
