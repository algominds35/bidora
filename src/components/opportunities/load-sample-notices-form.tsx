"use client";

import { useEffect } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { loadSampleNotices } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";

/** Unblocks empty Discover when SAM.gov is rate-limiting live Sync. */
export function LoadSampleNoticesForm() {
  const router = useRouter();
  const [state, action, pending] = useActionState(loadSampleNotices, {});

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <form action={action} className="flex flex-col items-center gap-1.5">
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Loading samples…" : "Load sample notices"}
      </Button>
      <p className="max-w-sm text-center text-[11px] text-[var(--muted)]">
        Labeled demo rows so you can keep testing while SAM.gov cools down.
        Not live procurement data.
      </p>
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
