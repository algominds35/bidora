"use client";

import { useActionState } from "react";
import { saveEmployee, type ActionState } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function EmployeeForm({
  defaults,
}: {
  defaults?: Record<string, string | number | boolean | null | undefined>;
}) {
  const [state, action, pending] = useActionState(saveEmployee, {} as ActionState);
  const d = defaults || {};
  const val = (key: string, fallback = "") => {
    const v = d[key];
    if (v == null || typeof v === "boolean") return fallback;
    return v;
  };

  return (
    <form action={action} className="space-y-4">
      {d.id ? <input type="hidden" name="id" value={String(d.id)} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" required defaultValue={val("fullName")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" defaultValue={val("title")} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="yearsExperience">Years experience</Label>
          <Input id="yearsExperience" name="yearsExperience" type="number" defaultValue={val("yearsExperience")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="yearsWithFirm">Years with firm</Label>
          <Input id="yearsWithFirm" name="yearsWithFirm" type="number" defaultValue={val("yearsWithFirm")} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="availability">Availability</Label>
          <Input id="availability" name="availability" placeholder="available / limited / unavailable" defaultValue={val("availability", "available")} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="disciplines">Disciplines (comma)</Label>
        <Input id="disciplines" name="disciplines" defaultValue={val("disciplines")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="licenses">Licenses (state|type|expires; …)</Label>
        <Input id="licenses" name="licenses" placeholder="CO|RA|2028-01-01; UT|PE|2027-06-01" defaultValue={val("licenses")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="certifications">Certifications (name|issuer|expires; …)</Label>
        <Input id="certifications" name="certifications" defaultValue={val("certifications")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="education">Education</Label>
        <Input id="education" name="education" defaultValue={val("education")} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="resumeSummary">Resume summary</Label>
        <textarea
          id="resumeSummary"
          name="resumeSummary"
          rows={4}
          className="w-full rounded-md border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
          defaultValue={String(val("resumeSummary"))}
        />
      </div>
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save person"}
      </Button>
    </form>
  );
}
