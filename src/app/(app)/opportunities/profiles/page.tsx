import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { listSearchProfiles } from "@/lib/queries/opportunities";
import { deleteSearchProfile, saveSearchProfile } from "@/lib/opportunities/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileForm } from "@/components/opportunities/profile-form";

async function ProfilesBody() {
  const session = await getSession();
  if (!session?.orgId) redirect("/onboarding");
  const profiles = listSearchProfiles(session.orgId);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
            Search profiles
          </h1>
          <p className="mt-1 text-sm text-[var(--charcoal)]/65">
            Saved filters by discipline, geography, NAICS/PSC, and set-aside.
          </p>
        </div>
        <Link href="/opportunities/discover">
          <Button variant="outline">Open Discover</Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create profile</CardTitle>
            <CardDescription>
              Used by Discover keyword/structured matching
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileForm action={saveSearchProfile} />
          </CardContent>
        </Card>

        <div className="space-y-3">
          {profiles.length === 0 ? (
            <EmptyState
              title="No profiles yet"
              description="Create a profile for architecture / CO / 541310 to triage Discover faster."
            />
          ) : (
            profiles.map((p) => (
              <Card key={p.id}>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <CardDescription>
                      {p.keywords || "No keywords"}
                      {p.setAside ? ` · ${p.setAside}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/opportunities/discover?profile=${p.id}`}>
                      <Button size="sm" variant="secondary">
                        Use
                      </Button>
                    </Link>
                    <form action={deleteSearchProfile}>
                      <input type="hidden" name="id" value={p.id} />
                      <Button size="sm" variant="ghost" type="submit">
                        Delete
                      </Button>
                    </form>
                  </div>
                </CardHeader>
                <CardContent className="text-xs text-[var(--charcoal)]/60">
                  States: {p.states || "[]"} · NAICS: {p.naics || "[]"} · PSC:{" "}
                  {p.psc || "[]"}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProfilesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <ProfilesBody />
    </Suspense>
  );
}
