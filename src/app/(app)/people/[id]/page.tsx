import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getEmployee } from "@/lib/queries/library";
import { scoreEmployeeCompleteness } from "@/lib/library/completeness";
import { queueResumeImport } from "@/lib/library/actions";
import { EmployeeForm } from "@/components/library/employee-form";
import { ResumeUploadForm } from "@/components/library/resume-upload-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function licensesDisplay(raw: string | null): string {
  if (!raw) return "";
  try {
    const v = JSON.parse(raw) as Array<{ state?: string; type?: string; expiresAt?: string }>;
    return v
      .map((l) => [l.state, l.type, l.expiresAt].filter(Boolean).join("|"))
      .join("; ");
  } catch {
    return raw;
  }
}

function certsDisplay(raw: string | null): string {
  if (!raw) return "";
  try {
    const v = JSON.parse(raw) as Array<{ name?: string; issuer?: string; expiresAt?: string }>;
    return v
      .map((c) => [c.name, c.issuer, c.expiresAt].filter(Boolean).join("|"))
      .join("; ");
  } catch {
    return raw;
  }
}

function parseList(raw: string | null): string {
  if (!raw) return "";
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.join(", ") : raw;
  } catch {
    return raw;
  }
}

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const { id } = await params;
  const person = getEmployee(session.orgId, id);
  if (!person) notFound();
  const completeness = scoreEmployeeCompleteness(person);

  // Expiring licenses (within 90 days of "today" from request time)
  let expiring: string[] = [];
  try {
    const licenses = person.licenses
      ? (JSON.parse(person.licenses) as Array<{ state?: string; type?: string; expiresAt?: string }>)
      : [];
    const today = new Date();
    const cutoff = new Date(today);
    cutoff.setUTCDate(cutoff.getUTCDate() + 90);
    const cutoffMs = cutoff.getTime();
    expiring = licenses
      .filter((l) => l.expiresAt && Date.parse(l.expiresAt) < cutoffMs)
      .map((l) => `${l.state} ${l.type} expires ${l.expiresAt}`);
  } catch {
    expiring = [];
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <Link href="/people" className="text-xs text-[var(--charcoal)]/55">
          ← People
        </Link>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          {person.fullName}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge variant="mint">{completeness.score}% complete</Badge>
          {person.isSynthetic ? <Badge variant="warn">Synthetic</Badge> : null}
          {person.resumeImportStatus === "needs_review" ? (
            <Badge variant="warn">Resume needs review</Badge>
          ) : null}
        </div>
      </div>

      {expiring.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Expiring credentials: {expiring.join("; ")}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Edit profile</CardTitle>
          </CardHeader>
          <CardContent>
            <EmployeeForm
              defaults={{
                ...person,
                disciplines: parseList(person.disciplines),
                licenses: licensesDisplay(person.licenses),
                certifications: certsDisplay(person.certifications),
              }}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Resume import scaffold</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-[var(--charcoal)]/65">
              Uploads go to a labeled review queue. Facts are never invented —
              AI enrichment only when keys are present and still requires human
              confirm.
            </p>
            <ResumeUploadForm employeeId={id} action={queueResumeImport} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
