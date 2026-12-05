"use client";

import { useEffect, useState } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { syncSamGovSearch } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SyncSamForm({
  compact = false,
  defaultKeywords = "architecture engineering A/E",
}: {
  compact?: boolean;
  defaultKeywords?: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(syncSamGovSearch, {});
  const [stuckHint, setStuckHint] = useState(false);

  useEffect(() => {
    if (state.ok) {
      router.refresh();
    }
  }, [state.ok, router]);

  useEffect(() => {
    if (!pending) {
      setStuckHint(false);
      return;
    }
    const t = window.setTimeout(() => setStuckHint(true), 35_000);
    return () => window.clearTimeout(t);
  }, [pending]);

  return (
    <form
      action={action}
      className={
        compact
          ? "flex flex-wrap items-center gap-2"
          : "flex w-full max-w-md flex-col gap-2"
      }
    >
      <Input
        name="keywords"
        placeholder="SAM keywords"
        defaultValue={defaultKeywords}
        className={compact ? "h-8 max-w-[220px]" : "h-8"}
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Syncing…" : "Sync SAM.gov"}
      </Button>
      {pending ? (
        <p className="basis-full text-[11px] text-[var(--muted)]">
          Usually finishes in under a minute. Don’t click again.
        </p>
      ) : null}
      {stuckHint ? (
        <p className="basis-full text-xs text-amber-800" role="status">
          Still Syncing… — SAM.gov is probably rate-limiting. Refresh this page,
          wait 2–3 minutes, then Sync once.
        </p>
      ) : null}
      {state.error ? (
        <p className="basis-full text-xs text-red-700" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="basis-full text-xs text-[var(--forest)]">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
