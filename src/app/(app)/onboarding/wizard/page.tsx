import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { getOrCreateOnboardingProgress } from "@/lib/onboarding/progress";
import {
  wizardAcknowledgeGaps,
  wizardFinishOpportunities,
  wizardSaveFirm,
  wizardSaveSearchProfile,
  wizardSeedSampleLibrary,
} from "@/lib/onboarding/wizard";
import { db } from "@/lib/db";
import { employees, orgs, projects } from "@/lib/db/schema";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { scoreProjectCompleteness } from "@/lib/library/completeness";

const STEPS = [
  { key: "org", label: "Org" },
  { key: "firm", label: "Firm" },
  { key: "search", label: "Search profile" },
  { key: "import", label: "Import" },
  { key: "gaps", label: "Gaps" },
  { key: "opportunities", label: "Opportunities" },
] as const;

export default async function OnboardingWizardPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");

  const progress = getOrCreateOnboardingProgress(session.orgId);
  const sp = await searchParams;
  const step = STEPS.some((s) => s.key === sp.step) ? sp.step! : "firm";
  const org = db.select().from(orgs).where(eq(orgs.id, session.orgId)).get();

  const projectRows = db
    .select()
    .from(projects)
    .where(eq(projects.orgId, session.orgId))
    .all();
  const peopleRows = db
    .select()
    .from(employees)
    .where(eq(employees.orgId, session.orgId))
    .all();

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <BidoraLogo size="lg" showTagline href="/overview" />
        <Link href="/overview" className="text-sm text-[var(--charcoal)]/55">
          Skip to workspace
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {STEPS.map((s) => {
          const done =
            (s.key === "org" && progress.stepOrg) ||
            (s.key === "firm" && progress.stepFirm) ||
            (s.key === "search" && progress.stepSearchProfile) ||
            (s.key === "import" && progress.stepImport) ||
            (s.key === "gaps" && progress.stepGaps) ||
            (s.key === "opportunities" && progress.stepOpportunities);
          return (
            <Link
              key={s.key}
              href={`/onboarding/wizard?step=${s.key}`}
              className={`rounded-md px-3 py-1.5 text-sm ${
                step === s.key
                  ? "bg-[var(--forest)] text-[var(--cloud)]"
                  : done
                    ? "bg-[var(--mint)]/40 text-[var(--forest)]"
                    : "bg-[var(--forest)]/8"
              }`}
            >
              {s.label}
            </Link>
          );
        })}
      </div>

      {step === "org" ? (
        <Card>
          <CardHeader>
            <CardTitle>Organization</CardTitle>
            <CardDescription>
              {org?.name} is ready. Continue to firm profile details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/onboarding/wizard?step=firm">
              <Button>Continue</Button>
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {step === "firm" ? (
        <Card>
          <CardHeader>
            <CardTitle>Firm profile</CardTitle>
            <CardDescription>
              UEI / CAGE / disciplines used for SF 330 Part II and eligibility.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={wizardSaveFirm} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="uei">SAM UEI</Label>
                <Input id="uei" name="uei" defaultValue={org?.uei || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cageCode">CAGE</Label>
                <Input
                  id="cageCode"
                  name="cageCode"
                  defaultValue={org?.cageCode || ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="samStatus">SAM status</Label>
                <select
                  id="samStatus"
                  name="samStatus"
                  defaultValue={org?.samRegistrationStatus || "unknown"}
                  className="h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="disciplines">Disciplines</Label>
                <Input
                  id="disciplines"
                  name="disciplines"
                  defaultValue={
                    org?.disciplines
                      ? JSON.parse(org.disciplines).join(", ")
                      : ""
                  }
                  placeholder="architecture, civil, structural"
                />
              </div>
              <Button type="submit">Save & continue</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {step === "search" ? (
        <Card>
          <CardHeader>
            <CardTitle>Search profile</CardTitle>
            <CardDescription>
              Filters Discover for relevant federal / invited work.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={wizardSaveSearchProfile} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Profile name</Label>
                <Input id="name" name="name" defaultValue="Primary A/E markets" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="keywords">Keywords</Label>
                <Input
                  id="keywords"
                  name="keywords"
                  placeholder="architecture engineering SF 330 QBS"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="states">States</Label>
                <Input id="states" name="states" placeholder="CO, UT, NM" />
              </div>
              <Button type="submit">Save profile & continue</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {step === "import" ? (
        <Card>
          <CardHeader>
            <CardTitle>Import projects & people</CardTitle>
            <CardDescription>
              Seed a review-labeled sample, or import later from Projects /
              People. Samples are never treated as verified qualifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-[var(--charcoal)]/65">
              Library now: {projectRows.length} projects · {peopleRows.length}{" "}
              people
            </p>
            <form action={wizardSeedSampleLibrary}>
              <Button type="submit">
                Add sample library stubs & continue
              </Button>
            </form>
            <Link href="/projects" className="block text-sm text-[var(--forest)]">
              Open Projects to import CSV instead →
            </Link>
          </CardContent>
        </Card>
      ) : null}

      {step === "gaps" ? (
        <Card>
          <CardHeader>
            <CardTitle>Completeness gaps</CardTitle>
            <CardDescription>
              Review missing SF 330 fields before first pursuits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-2 text-sm">
              {projectRows.slice(0, 5).map((p) => {
                const score = scoreProjectCompleteness(p);
                return (
                  <li
                    key={p.id}
                    className="rounded-md border border-[var(--forest)]/10 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{p.name}</span>
                      <Badge variant={score.score >= 70 ? "mint" : "warn"}>
                        {score.score}%
                      </Badge>
                    </div>
                    {score.missing.length ? (
                      <p className="text-xs text-amber-800">
                        Missing: {score.missing.slice(0, 4).join(", ")}
                      </p>
                    ) : null}
                  </li>
                );
              })}
              {projectRows.length === 0 ? (
                <li className="text-[var(--charcoal)]/55">
                  No projects yet — go back to Import.
                </li>
              ) : null}
            </ul>
            <form action={wizardAcknowledgeGaps}>
              <Button type="submit">Acknowledge gaps & continue</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {step === "opportunities" ? (
        <Card>
          <CardHeader>
            <CardTitle>First opportunities</CardTitle>
            <CardDescription>
              Finish with a sample invited RFP or open Discover when SAM.gov is
              connected.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={wizardFinishOpportunities}>
              <Button type="submit">Finish onboarding → Overview</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
