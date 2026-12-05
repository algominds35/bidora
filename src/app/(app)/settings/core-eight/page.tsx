import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  coreEightSummaryLine,
  getCoreEightStatus,
} from "@/lib/core-eight/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function stateBadge(state: string) {
  if (state === "works_offline") return <Badge variant="mint">Works offline</Badge>;
  if (state === "partial") return <Badge variant="outline">Partial</Badge>;
  return <Badge variant="warn">Needs credentials</Badge>;
}

export default async function CoreEightPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const status = getCoreEightStatus();

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--forest)]/60">
            Settings
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Core Eight capabilities
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            VOUND-critical Bidora slices that must be real and testable.{" "}
            {coreEightSummaryLine(status.capabilities)}.
          </p>
        </div>
        <Link href="/settings/integrations">
          <Button variant="outline">Integration keys</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Credential snapshot</CardTitle>
          <CardDescription>
            Honest connection state — missing keys never fake success
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Badge variant={status.credentials.samGov ? "mint" : "outline"}>
            SAM.gov {status.credentials.samGov ? "keyed" : "offline"}
          </Badge>
          <Badge variant={status.credentials.ai ? "mint" : "outline"}>
            AI {status.credentials.ai ? "keyed" : "offline"}
          </Badge>
          <Badge variant={status.credentials.stripe ? "mint" : "outline"}>
            Stripe {status.credentials.stripe ? "keyed" : "offline"}
          </Badge>
          <Badge variant={status.credentials.email ? "mint" : "outline"}>
            Email {status.credentials.email ? "keyed" : "offline"}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {status.capabilities.map((cap) => (
          <Card key={cap.id} id={cap.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">
                  {cap.number}. {cap.name}
                </CardTitle>
                {stateBadge(cap.state)}
              </div>
              <CardDescription>
                Parity {cap.parityRefs.join(", ")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-[var(--charcoal)]/75">{cap.notes}</p>
              <p>
                <span className="text-[var(--charcoal)]/55">Verify:</span>{" "}
                {cap.verify}
              </p>
              <Link
                href={cap.testPath}
                className="inline-flex text-[var(--forest)] underline-offset-2 hover:underline"
              >
                Open {cap.testPath} →
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
