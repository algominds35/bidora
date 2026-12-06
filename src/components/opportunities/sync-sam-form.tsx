"use client";

import { useEffect, useState } from "react";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { syncSamGovSearch } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** v2: bulk CSV is primary Sync — ignore old API-429 cooldowns from v1 key. */
const COOLDOWN_KEY = "bidora_sam_sync_cooldown_until_v2";
/** Only used when Opportunities API fallback returns 429. */
const COOLDOWN_MS = 10 * 60 * 1000;

function readCooldownRemaining(): number {
  if (typeof window === "undefined") return 0;
  try {
    const until = Number(window.localStorage.getItem(COOLDOWN_KEY) || 0);
    return Math.max(0, until - Date.now());
  } catch {
    return 0;
  }
}

function startCooldown() {
  try {
    window.localStorage.setItem(
      COOLDOWN_KEY,
      String(Date.now() + COOLDOWN_MS),
    );
  } catch {
    /* ignore */
  }
}

export function SyncSamForm({
  compact = false,
  /** Empty = nationwide A/E (NAICS/title). Keywords only narrow further. */
  defaultKeywords = "",
}: {
  compact?: boolean;
  defaultKeywords?: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(syncSamGovSearch, {});
  const [stuckHint, setStuckHint] = useState(false);
  const [cooldownMs, setCooldownMs] = useState(0);

  useEffect(() => {
    setCooldownMs(readCooldownRemaining());
    const id = window.setInterval(() => {
      setCooldownMs(readCooldownRemaining());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (state.ok) {
      try {
        window.localStorage.removeItem(COOLDOWN_KEY);
      } catch {
        /* ignore */
      }
      setCooldownMs(0);
      router.refresh();
    }
  }, [state.ok, router]);

  useEffect(() => {
    // Only cooldown on Opportunities API rate limits — bulk CSV Sync has no key quota.
    if (state.error && /429|rate limit/i.test(state.error)) {
      startCooldown();
      setCooldownMs(COOLDOWN_MS);
    }
  }, [state.error]);

  useEffect(() => {
    if (!pending) {
      setStuckHint(false);
      return;
    }
    const t = window.setTimeout(() => setStuckHint(true), 90_000);
    return () => window.clearTimeout(t);
  }, [pending]);

  const coolingDown = cooldownMs > 0;
  const cooldownSec = Math.ceil(cooldownMs / 1000);
  const disabled = pending || coolingDown;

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
        placeholder="Optional filter (blank = nationwide A/E)"
        defaultValue={defaultKeywords}
        className={compact ? "h-8 max-w-[240px]" : "h-8"}
        disabled={disabled}
      />
      <input type="hidden" name="full" value="1" />
      <Button type="submit" size="sm" disabled={disabled}>
        {pending
          ? "Syncing…"
          : coolingDown
            ? `Wait ${cooldownSec}s`
            : "Sync SAM.gov"}
      </Button>
      {pending ? (
        <p className="basis-full text-[11px] text-[var(--muted)]">
          Nationwide A/E from the SAM daily CSV (up to 3,000 genuine matches →
          Postgres). Can take 1–2 minutes — don’t click again.
        </p>
      ) : null}
      {coolingDown ? (
        <p className="basis-full text-xs text-amber-800" role="status">
          SAM.gov asked us to slow down. Sync unlocks in {cooldownSec}s — this
          is normal for their public API, not a Bidora outage.
        </p>
      ) : null}
      {stuckHint ? (
        <p className="basis-full text-xs text-amber-800" role="status">
          Still Syncing… — refresh the page, wait a few minutes, then try once.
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
