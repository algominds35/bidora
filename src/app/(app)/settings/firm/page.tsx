import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { getFirmProfile } from "@/lib/queries/library";
import { FirmProfileForm } from "@/components/library/firm-profile-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function FirmSettingsPage() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const { org, offices } = getFirmProfile(session.orgId);
  if (!org) redirect("/settings");
  const canEditSensitive = can(session.role, "firm.sensitive");
  const hq = offices.find((o) => o.isHq);

  let certs: Record<string, boolean> = {};
  let insurance: Record<string, string | null> = {};
  let reps: Array<{ fullName?: string; title?: string; email?: string }> = [];
  try {
    certs = org.certifications ? JSON.parse(org.certifications) : {};
  } catch {
    certs = {};
  }
  try {
    insurance = org.insurance ? JSON.parse(org.insurance) : {};
  } catch {
    insurance = {};
  }
  try {
    reps = org.authorizedReps ? JSON.parse(org.authorizedReps) : [];
  } catch {
    reps = [];
  }

  let disciplines = "";
  let naics = "";
  try {
    disciplines = org.disciplines ? JSON.parse(org.disciplines).join(", ") : "";
  } catch {
    disciplines = org.disciplines || "";
  }
  try {
    naics = org.primaryNaics ? JSON.parse(org.primaryNaics).join(", ") : "";
  } catch {
    naics = org.primaryNaics || "";
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Firm profile
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          UEI, CAGE, SAM, certifications, insurance, and authorized reps.
          Sensitive fields require owner/admin.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings">
          Team
        </Link>
        <Link className="rounded-md bg-[var(--forest)] px-3 py-1.5 text-[var(--cloud)]" href="/settings/firm">
          Firm
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/review-queue">
          Review queue
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/billing">
          Billing
        </Link>
        <Link className="rounded-md px-3 py-1.5 hover:bg-[var(--forest)]/8" href="/settings/integrations">
          Integrations
        </Link>
      </div>

      {!canEditSensitive ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          Your role (<Badge variant="outline">{session.role}</Badge>) can view
          firm data but cannot edit UEI/CAGE/SAM/insurance/authorized reps.
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Company record</CardTitle>
          <CardDescription>
            Used by Go/No-Go eligibility against verified fields only
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FirmProfileForm
            canEditSensitive={canEditSensitive}
            defaults={{
              name: org.name,
              brandDisplayName: org.brandDisplayName,
              disciplines,
              primaryNaics: naics,
              legalEntityType: org.legalEntityType,
              yearEstablished: org.yearEstablished,
              employeeCountBand: org.employeeCountBand,
              uei: org.uei,
              cageCode: org.cageCode,
              samRegistrationStatus: org.samRegistrationStatus,
              samExpiration: org.samExpiration,
              cert_dbe: certs.dbe,
              cert_wbe: certs.wbe,
              cert_sdvosb: certs.sdvosb,
              cert_sb: certs.small_business,
              cert_hubzone: certs.hubzone,
              cert_8a: certs.eight_a,
              ins_gl: insurance.general_liability,
              ins_pl: insurance.professional_liability,
              ins_wc: insurance.workers_comp,
              authorizedReps: reps
                .map((r) => [r.fullName, r.title, r.email].filter(Boolean).join("|"))
                .join("; "),
              hqName: hq?.name,
              hqCity: hq?.city,
              hqState: hq?.state,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
