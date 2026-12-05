"use client";

import { useActionState } from "react";
import { saveFirmProfile, type ActionState } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Defaults = {
  name?: string | null;
  brandDisplayName?: string | null;
  disciplines?: string | null;
  primaryNaics?: string | null;
  legalEntityType?: string | null;
  yearEstablished?: number | null;
  employeeCountBand?: string | null;
  uei?: string | null;
  cageCode?: string | null;
  samRegistrationStatus?: string | null;
  samExpiration?: string | null;
  cert_dbe?: boolean;
  cert_wbe?: boolean;
  cert_sdvosb?: boolean;
  cert_sb?: boolean;
  cert_hubzone?: boolean;
  cert_8a?: boolean;
  ins_gl?: string | null;
  ins_pl?: string | null;
  ins_wc?: string | null;
  authorizedReps?: string | null;
  hqName?: string | null;
  hqCity?: string | null;
  hqState?: string | null;
};

export function FirmProfileForm({
  defaults,
  canEditSensitive,
}: {
  defaults: Defaults;
  canEditSensitive: boolean;
}) {
  const [state, action, pending] = useActionState(saveFirmProfile, {} as ActionState);
  const d = defaults;

  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="name">Legal / display name</Label>
          <Input id="name" name="name" required defaultValue={d.name || ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="brandDisplayName">Brand display name</Label>
          <Input id="brandDisplayName" name="brandDisplayName" defaultValue={d.brandDisplayName || ""} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="legalEntityType">Entity type</Label>
          <Input id="legalEntityType" name="legalEntityType" defaultValue={d.legalEntityType || ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="yearEstablished">Year established</Label>
          <Input id="yearEstablished" name="yearEstablished" type="number" defaultValue={d.yearEstablished ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="employeeCountBand">Employee band</Label>
          <Input id="employeeCountBand" name="employeeCountBand" defaultValue={d.employeeCountBand || ""} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="disciplines">Disciplines (comma)</Label>
          <Input id="disciplines" name="disciplines" defaultValue={d.disciplines || ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="primaryNaics">Primary NAICS (comma)</Label>
          <Input id="primaryNaics" name="primaryNaics" defaultValue={d.primaryNaics || ""} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="hqName">HQ office name</Label>
          <Input id="hqName" name="hqName" defaultValue={d.hqName || ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hqCity">HQ city</Label>
          <Input id="hqCity" name="hqCity" defaultValue={d.hqCity || ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hqState">HQ state</Label>
          <Input id="hqState" name="hqState" maxLength={2} defaultValue={d.hqState || ""} />
        </div>
      </div>

      <fieldset disabled={!canEditSensitive} className="space-y-4 rounded-xl border border-[var(--forest)]/15 p-4 disabled:opacity-60">
        <legend className="px-1 text-sm font-medium">Sensitive fields (owner/admin)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="uei">UEI</Label>
            <Input id="uei" name="uei" defaultValue={d.uei || ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cageCode">CAGE</Label>
            <Input id="cageCode" name="cageCode" defaultValue={d.cageCode || ""} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="samRegistrationStatus">SAM status</Label>
            <Input id="samRegistrationStatus" name="samRegistrationStatus" placeholder="active / inactive" defaultValue={d.samRegistrationStatus || ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="samExpiration">SAM expiration</Label>
            <Input id="samExpiration" name="samExpiration" type="date" defaultValue={d.samExpiration?.slice(0, 10) || ""} />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          {[
            ["cert_sb", "Small business", d.cert_sb],
            ["cert_dbe", "DBE", d.cert_dbe],
            ["cert_wbe", "WBE", d.cert_wbe],
            ["cert_sdvosb", "SDVOSB", d.cert_sdvosb],
            ["cert_hubzone", "HUBZone", d.cert_hubzone],
            ["cert_8a", "8(a)", d.cert_8a],
          ].map(([name, label, checked]) => (
            <label key={String(name)} className="flex items-center gap-2">
              <input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} />
              {label}
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="ins_gl">GL policy #</Label>
            <Input id="ins_gl" name="ins_gl" defaultValue={d.ins_gl || ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ins_pl">PL / E&O #</Label>
            <Input id="ins_pl" name="ins_pl" defaultValue={d.ins_pl || ""} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ins_wc">Workers comp #</Label>
            <Input id="ins_wc" name="ins_wc" defaultValue={d.ins_wc || ""} />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="authorizedReps">Authorized reps (name|title|email; …)</Label>
          <Input id="authorizedReps" name="authorizedReps" defaultValue={d.authorizedReps || ""} />
        </div>
      </fieldset>

      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.message ? <p className="text-sm text-[var(--forest)]">{state.message}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save firm profile"}
      </Button>
    </form>
  );
}
