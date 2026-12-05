"use client";

import { useEffect } from "react";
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

  useEffect(() => {
    if (state.ok) {
      router.refresh();
    }
  }, [state.ok, router]);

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
