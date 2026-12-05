"use client";

import { useActionState, useState, useTransition } from "react";
import {
  recordGoNoGoDecision,
  runGoNoGoDraft,
} from "@/lib/library/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EligibilityActions({ opportunityId }: { opportunityId: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [state, action, saving] = useActionState(recordGoNoGoDecision, {});

  return (
    <div className="space-y-3">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await runGoNoGoDraft(opportunityId);
            setMsg(res.error || res.message || null);
          })
        }
      >
        {pending ? "Evaluating…" : "Refresh scorecard"}
      </Button>
      {msg ? <p className="text-xs text-[var(--charcoal)]/70">{msg}</p> : null}

      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="opportunityId" value={opportunityId} />
        <select
          name="decision"
          className="h-9 rounded-md border border-[var(--forest)]/15 bg-white px-2 text-sm"
          defaultValue="go"
        >
          <option value="go">Go</option>
          <option value="no_go">No-Go</option>
          <option value="defer">Defer</option>
        </select>
        <Input name="rationale" placeholder="Rationale" className="min-w-[200px]" />
        <Button type="submit" size="sm" disabled={saving}>
          Record decision
        </Button>
      </form>
      {state.error ? <p className="text-xs text-red-700">{state.error}</p> : null}
      {state.message ? (
        <p className="text-xs text-[var(--forest)]">{state.message}</p>
      ) : null}
    </div>
  );
}
