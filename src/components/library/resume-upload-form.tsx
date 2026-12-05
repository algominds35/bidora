"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ResumeUploadForm({
  employeeId,
  action,
}: {
  employeeId: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="employeeId" value={employeeId} />
      <Input name="file" type="file" accept=".pdf,.docx,.txt" required />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Queuing…" : "Queue for review"}
      </Button>
      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.message ? <p className="text-sm text-[var(--forest)]">{state.message}</p> : null}
    </form>
  );
}
