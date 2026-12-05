import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import {
  getProject,
  listEmployees,
  listProjectPeople,
} from "@/lib/queries/library";
import { scoreProjectCompleteness } from "@/lib/library/completeness";
import { linkProjectEmployee } from "@/lib/library/actions";
import { ProjectForm } from "@/components/library/project-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function parseList(raw: string | null): string {
  if (!raw) return "";
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.join(", ") : raw;
  } catch {
    return raw;
  }
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const { id } = await params;
  const project = getProject(session.orgId, id);
  if (!project) notFound();

  const completeness = scoreProjectCompleteness(project);
  const linked = listProjectPeople(id);
  const people = listEmployees(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/projects" className="text-xs text-[var(--charcoal)]/55">
            ← Projects
          </Link>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            {project.name}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="mint">{completeness.score}% complete</Badge>
            {project.isSynthetic ? <Badge variant="warn">Synthetic</Badge> : null}
            <Badge variant="outline">{project.reviewStatus}</Badge>
          </div>
        </div>
      </div>

      {completeness.missing.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Missing for completeness: {completeness.missing.join(", ")}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Edit project</CardTitle>
          </CardHeader>
          <CardContent>
            <ProjectForm
              defaults={{
                ...project,
                disciplines: parseList(project.disciplines),
                relevanceTags: parseList(project.relevanceTags),
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>People on project</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {linked.length === 0 ? (
              <p className="text-sm text-[var(--charcoal)]/60">No links yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {linked.map((l) => (
                  <li key={l.employeeId} className="flex justify-between">
                    <Link className="hover:underline" href={`/people/${l.employeeId}`}>
                      {l.fullName}
                    </Link>
                    <span className="text-[var(--charcoal)]/55">
                      {l.roleOnProject || l.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <form action={linkProjectEmployee} className="space-y-2 border-t border-[var(--forest)]/10 pt-3">
              <input type="hidden" name="projectId" value={id} />
              <select
                name="employeeId"
                className="h-10 w-full rounded-md border border-[var(--forest)]/15 bg-white px-2 text-sm"
                required
              >
                <option value="">Select employee</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
              <Input name="roleOnProject" placeholder="Role on project" />
              <Button type="submit" size="sm">
                Link person
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
