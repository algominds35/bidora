"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function DiscoverError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[bidora] Discover error", error.digest || error.message);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-[1.25rem] font-semibold text-[var(--charcoal)]">
        Discover couldn’t load
      </h1>
      <p className="text-[13px] text-[var(--muted)]">
        This live host is still on <strong>Local Dev Auth + SQLite</strong>{" "}
        (see the setup banner). Sync writes to an ephemeral per-instance{" "}
        <code>/tmp</code> database, so Discover can fail across reloads. For a
        real firm workspace, configure Neon Postgres (
        <code>DATABASE_URL</code> + <code>DATABASE_DRIVER=postgres</code>) in
        Vercel and redeploy. Meanwhile: Try again, open Pipeline, or use{" "}
        <strong>Enter demo workspace</strong> for a seeded firm.
      </p>
      {error.digest ? (
        <p className="text-[11px] text-[var(--muted)]">Ref {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link href="/opportunities/discover">
          <Button type="button" variant="outline">
            Reload Discover
          </Button>
        </Link>
        <Link href="/opportunities">
          <Button type="button" variant="outline">
            Open Pipeline
          </Button>
        </Link>
        <Link href="/overview">
          <Button type="button" variant="ghost">
            Overview
          </Button>
        </Link>
      </div>
    </div>
  );
}
