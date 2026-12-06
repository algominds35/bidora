"use client";

import { useActionState } from "react";
import {
  addPartner,
  approveApplication,
  exportPdfAction,
  exportZipAction,
  finalizeApplication,
  refreshCompliance,
  saveApplicationSelections,
  updateSectionNarrative,
  type ActionState,
} from "@/lib/applications/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initial: ActionState = {};

function Feedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p className="text-sm text-red-700" role="alert">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return <p className="text-sm text-[var(--forest)]">{state.message}</p>;
  }
  return null;
}

export function SelectionsForm({
  applicationId,
  opportunityId,
  projects,
  employees,
}: {
  applicationId: string;
  opportunityId?: string | null;
  projects: Array<{
    id: string;
    name: string;
    reviewStatus: string | null;
    completenessScore: number | null;
    selected: boolean;
    ownerClient: string | null;
  }>;
  employees: Array<{
    id: string;
    fullName: string;
    title: string | null;
    reviewStatus: string | null;
    selected: boolean;
  }>;
}) {
  const [state, action, pending] = useActionState(
    saveApplicationSelections,
    initial,
  );

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[var(--forest)]">
            Example projects (Section F)
          </legend>
          <p className="text-xs text-[var(--charcoal)]/55">
            Only library rows are used — unverified rows stay highlighted.
          </p>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-[var(--forest)]/10 p-3">
            {projects.length === 0 ? (
              <p className="text-xs text-[var(--charcoal)]/55">
                No library projects on this instance yet. Refresh the page or
                open Packages again to re-seed the demo library.
              </p>
            ) : null}
            {projects.map((p) => (
              <label
                key={p.id}
                className={`flex cursor-pointer items-start gap-2 rounded-md p-2 text-sm ${
                  p.reviewStatus !== "verified"
                    ? "bg-amber-50"
                    : "hover:bg-[var(--forest)]/5"
                }`}
              >
                <input
                  type="checkbox"
                  name="projectIds"
                  value={p.id}
                  defaultChecked={p.selected}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium">{p.name}</span>
                  <span className="block text-xs text-[var(--charcoal)]/55">
                    {p.ownerClient || "No owner"} · {p.reviewStatus} ·{" "}
                    {p.completenessScore ?? 0}% complete
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-[var(--forest)]">
            Key personnel (Section E)
          </legend>
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-[var(--forest)]/10 p-3">
            {employees.length === 0 ? (
              <p className="text-xs text-[var(--charcoal)]/55">
                No library personnel on this instance yet. Refresh to re-seed.
              </p>
            ) : null}
            {employees.map((e) => (
              <label
                key={e.id}
                className={`flex cursor-pointer items-start gap-2 rounded-md p-2 text-sm ${
                  e.reviewStatus !== "verified"
                    ? "bg-amber-50"
                    : "hover:bg-[var(--forest)]/5"
                }`}
              >
                <input
                  type="checkbox"
                  name="employeeIds"
                  value={e.id}
                  defaultChecked={e.selected}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium">{e.fullName}</span>
                  <span className="block text-xs text-[var(--charcoal)]/55">
                    {e.title || "No title"} · {e.reviewStatus}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Populate from selections"}
      </Button>
    </form>
  );
}

export function NarrativeForm({
  applicationId,
  opportunityId,
  sectionKey,
  narrative,
}: {
  applicationId: string;
  opportunityId?: string | null;
  sectionKey: string;
  narrative: string;
}) {
  const [state, action, pending] = useActionState(
    updateSectionNarrative,
    initial,
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <input type="hidden" name="sectionKey" value={sectionKey} />
      <Label htmlFor="narrative">Section H narrative (human-authored)</Label>
      <textarea
        id="narrative"
        name="narrative"
        defaultValue={narrative}
        rows={6}
        className="w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
        placeholder="Do not paste unverified qualifications. Author evaluation-factor responses here."
      />
      <Feedback state={state} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save narrative"}
      </Button>
    </form>
  );
}

export function ComplianceRefreshForm({
  applicationId,
  opportunityId,
}: {
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [state, action, pending] = useActionState(refreshCompliance, initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Refreshing…" : "Refresh compliance matrix"}
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function ApprovalForm({
  applicationId,
  opportunityId,
}: {
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [state, action, pending] = useActionState(approveApplication, initial);
  return (
    <form action={action} className="space-y-3 rounded-lg border border-[var(--forest)]/15 bg-[var(--cloud)] p-4">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <p className="text-sm text-[var(--charcoal)]/75">
        Explicit human approval is required before finalize. Bidora will not
        invent signatures or qualifications.
      </p>
      <Label htmlFor="confirmApproval">Type APPROVE to confirm</Label>
      <Input id="confirmApproval" name="confirmApproval" placeholder="APPROVE" />
      <Feedback state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Approving…" : "Approve application"}
      </Button>
    </form>
  );
}

export function FinalizeForm({
  applicationId,
  opportunityId,
}: {
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [state, action, pending] = useActionState(finalizeApplication, initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Finalizing…" : "Finalize + versioned PDF"}
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function ExportForms({
  applicationId,
  opportunityId,
}: {
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [pdfState, pdfAction, pdfPending] = useActionState(
    exportPdfAction,
    initial,
  );
  const [zipState, zipAction, zipPending] = useActionState(
    exportZipAction,
    initial,
  );
  return (
    <div className="flex flex-wrap gap-3">
      <form action={pdfAction}>
        <input type="hidden" name="applicationId" value={applicationId} />
        {opportunityId ? (
          <input type="hidden" name="opportunityId" value={opportunityId} />
        ) : null}
        <Button type="submit" variant="secondary" disabled={pdfPending}>
          {pdfPending ? "Exporting…" : "Export PDF preview"}
        </Button>
      </form>
      <form action={zipAction}>
        <input type="hidden" name="applicationId" value={applicationId} />
        {opportunityId ? (
          <input type="hidden" name="opportunityId" value={opportunityId} />
        ) : null}
        <Button type="submit" variant="secondary" disabled={zipPending}>
          {zipPending ? "Zipping…" : "Export package ZIP"}
        </Button>
      </form>
      <Feedback state={pdfState.error || pdfState.message ? pdfState : zipState} />
    </div>
  );
}

export function PartnerForm({
  applicationId,
  opportunityId,
}: {
  applicationId: string;
  opportunityId?: string | null;
}) {
  const [state, action, pending] = useActionState(addPartner, initial);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      {opportunityId ? (
        <input type="hidden" name="opportunityId" value={opportunityId} />
      ) : null}
      <div className="space-y-1">
        <Label htmlFor="partnerName">Partner / subconsultant</Label>
        <Input id="partnerName" name="partnerName" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="role">Role</Label>
        <select
          id="role"
          name="role"
          className="h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 text-sm"
          defaultValue="subconsultant"
        >
          <option value="subconsultant">Subconsultant</option>
          <option value="JV">Joint venture</option>
          <option value="prime_partner">Prime partner</option>
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="disciplines">Disciplines (comma-separated)</Label>
        <Input id="disciplines" name="disciplines" placeholder="structural, mep" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="contactName">Contact</Label>
        <Input id="contactName" name="contactName" />
      </div>
      <div className="sm:col-span-2">
        <Feedback state={state} />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Adding…" : "Associate partner"}
        </Button>
      </div>
    </form>
  );
}
