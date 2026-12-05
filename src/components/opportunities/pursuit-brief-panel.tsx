import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PursuitBrief } from "@/lib/analysis/brief";

export function PursuitBriefPanel({ brief }: { brief: PursuitBrief }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--forest)]/15 bg-[var(--cloud)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--forest)]">
            Pursuit brief
          </h2>
          <Badge variant="outline">{brief.knockoutCount} KO</Badge>
          <Badge variant="muted">{brief.evaluationFactorCount} eval factors</Badge>
        </div>
        <p className="mt-2 text-sm text-[var(--charcoal)]/70">{brief.modeNote}</p>
        <p className="mt-1 text-xs text-[var(--charcoal)]/50">
          Generated{" "}
          {new Date(brief.generatedAt).toLocaleString("en-US", {
            timeZone: "Europe/Paris",
          })}{" "}
          (Europe/Paris)
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {brief.sections.map((section) => (
          <Card key={section.key}>
            <CardHeader>
              <CardTitle className="text-base">{section.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {section.items.map((item, idx) => (
                <div
                  key={`${section.key}-${idx}`}
                  className="border-b border-[var(--forest)]/8 pb-2 last:border-0"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-[var(--charcoal)]">
                      {item.label}
                    </p>
                    {item.severity === "block" ? (
                      <Badge variant="warn">Block</Badge>
                    ) : null}
                    {item.severity === "warn" ? (
                      <Badge variant="outline">Warn</Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-[var(--charcoal)]/70">
                    {item.detail}
                  </p>
                  {item.citation ? (
                    <p className="mt-1 text-xs text-[var(--charcoal)]/50">
                      Cite: “{item.citation}”
                    </p>
                  ) : null}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recommended next steps</CardTitle>
          <CardDescription>Core Eight path — no auto-submit</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--charcoal)]/75">
            {brief.recommendedNext.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
