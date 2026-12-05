"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CsvImportForm({
  action,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <Input name="file" type="file" accept=".csv,text/csv" required className="max-w-[220px]" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Importing…" : "Import CSV"}
      </Button>
      {state.error ? <p className="w-full text-xs text-red-700">{state.error}</p> : null}
      {state.message ? <p className="w-full text-xs text-[var(--forest)]">{state.message}</p> : null}
    </form>
  );
}
