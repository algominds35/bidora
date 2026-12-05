"use client";

import { useActionState } from "react";
import { uploadOpportunityDocument } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DocumentUploadForm({ opportunityId }: { opportunityId: string }) {
  const [state, action, pending] = useActionState(uploadOpportunityDocument, {});

  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-3 rounded-xl border border-dashed border-[var(--forest)]/20 bg-white/60 p-4"
    >
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <div className="space-y-1">
        <Label htmlFor="file">Upload PDF / DOCX / TXT</Label>
        <Input id="file" name="file" type="file" accept=".pdf,.docx,.txt,.md,application/pdf" required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Uploading…" : "Upload & parse"}
      </Button>
      {state.error ? <p className="w-full text-sm text-red-700">{state.error}</p> : null}
      {state.message ? (
        <p className="w-full text-sm text-[var(--forest)]">{state.message}</p>
      ) : null}
    </form>
  );
}
