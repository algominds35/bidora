import Link from "next/link";
import { ProjectForm } from "@/components/library/project-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          New project
        </h1>
        <Link href="/projects">
          <Button variant="ghost">Cancel</Button>
        </Link>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>SF 330 Section F fields</CardTitle>
        </CardHeader>
        <CardContent>
          <ProjectForm />
        </CardContent>
      </Card>
    </div>
  );
}
