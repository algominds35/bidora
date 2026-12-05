"use client";

import { useActionState } from "react";
import { syncSamGovSearch } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SyncSamForm() {
  const [state, action, pending] = useActionState(syncSamGovSearch, {});

  return (
    <form action={action} className="space-y-2">
      <Input
        name="keywords"
        placeholder="SAM keywords"
        defaultValue="architecture engineering A/E"
      />
      <Button type="submit" size="sm" className="w-full" disabled={pending}>
        {pending ? "Syncing…" : "Sync SAM.gov"}
      </Button>
      {state.error ? (
        <p className="text-xs text-red-700" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="text-xs text-[var(--forest)]">{state.message}</p>
      ) : null}
    </form>
  );
}
