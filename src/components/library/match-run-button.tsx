"use client";

import { useState, useTransition } from "react";
import { runOpportunityMatching } from "@/lib/library/actions";
import { Button } from "@/components/ui/button";

export function MatchRunButton({ opportunityId }: { opportunityId: string }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await runOpportunityMatching(opportunityId);
            setMessage(res.error || res.message || null);
          })
        }
      >
        {pending ? "Matching…" : "Run matching"}
      </Button>
      {message ? <p className="text-xs text-[var(--charcoal)]/70">{message}</p> : null}
    </div>
  );
}
