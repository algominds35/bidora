"use client";

import { useActionState } from "react";
import { saveProject, type ActionState } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProjectForm({
  defaults,
}: {
  defaults?: Record<string, string | number | boolean | null | undefined>;
}) {
  const [state, action, pending] = useActionState(saveProject, {} as ActionState);
  const d = defaults || {};
  const val = (key: string) => {
    const v = d[key];
    if (v == null || typeof v === "boolean") return "";
    return v;
  };

  return (
    <form action={action} className="space-y-4">
      {d.id ? <input type="hidden" name="id" value={String(d.id)} /> : null}
      <div className="space-y-1">
        <Label htmlFor="name">Project name</Label>
        <Input id="name" name="name" required defaultValue={val("name")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="ownerClient">Owner / client</Label>
          <Input id="ownerClient" name="ownerClient" defaultValue={val("ownerClient")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="clientContact">Client contact</Label>
          <Input id="clientContact" name="clientContact" defaultValue={val("clientContact")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor="locationCity">City</Label>
          <Input id="locationCity" name="locationCity" defaultValue={val("locationCity")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="locationState">State</Label>
          <Input id="locationState" name="locationState" maxLength={2} defaultValue={val("locationState")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="completionYear">Completion year</Label>
          <Input id="completionYear" name="completionYear" type="number" defaultValue={val("completionYear")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="squareFootage">Sq ft</Label>
          <Input id="squareFootage" name="squareFootage" type="number" defaultValue={val("squareFootage")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="constructionCost">Construction cost</Label>
          <Input id="constructionCost" name="constructionCost" type="number" defaultValue={val("constructionCost")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="firmFee">Firm fee</Label>
          <Input id="firmFee" name="firmFee" type="number" defaultValue={val("firmFee")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="firmRole">Firm role</Label>
          <Input id="firmRole" name="firmRole" placeholder="prime / sub / JV" defaultValue={val("firmRole")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="typology">Typology</Label>
          <Input id="typology" name="typology" defaultValue={val("typology")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ownerType">Owner type</Label>
          <Input id="ownerType" name="ownerType" placeholder="federal / state / local / private" defaultValue={val("ownerType")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="sf330ProfileCode">SF 330 profile code</Label>
          <Input id="sf330ProfileCode" name="sf330ProfileCode" defaultValue={val("sf330ProfileCode")} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="disciplines">Disciplines (comma)</Label>
        <Input id="disciplines" name="disciplines" defaultValue={val("disciplines")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="relevanceTags">Relevance tags (comma)</Label>
        <Input id="relevanceTags" name="relevanceTags" defaultValue={val("relevanceTags")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="scopeSummary">Scope summary</Label>
        <textarea
          id="scopeSummary"
          name="scopeSummary"
          rows={4}
          className="w-full rounded-md border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
          defaultValue={String(val("scopeSummary"))}
        />
      </div>
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save project"}
      </Button>
    </form>
  );
}
