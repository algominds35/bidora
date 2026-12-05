"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createManualOpportunity } from "@/lib/opportunities/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewOpportunityPage() {
  const [state, action, pending] = useActionState(createManualOpportunity, {});

  return (
    <div className="mx-auto max-w-xl space-y-6 animate-fade-up">
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)]">
          Manual / invited RFP
        </h1>
        <p className="mt-1 text-sm text-[var(--charcoal)]/65">
          Create an org-scoped opportunity that did not come from SAM.gov.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Opportunity details</CardTitle>
          <CardDescription>Source attribution: manual</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" required placeholder="Invited RFP — …" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agency">Agency / owner</Label>
              <Input id="agency" name="agency" placeholder="City & County of Denver" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input id="location" name="location" placeholder="Denver, CO" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dueAt">Due date</Label>
                <Input id="dueAt" name="dueAt" type="date" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="setAside">Set-aside</Label>
              <Input id="setAside" name="setAside" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="summary">Summary</Label>
              <textarea
                id="summary"
                name="summary"
                rows={4}
                className="w-full rounded-md border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
              />
            </div>
            {state.error ? (
              <p className="text-sm text-red-700" role="alert">
                {state.error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create opportunity"}
              </Button>
              <Link href="/opportunities">
                <Button type="button" variant="ghost">
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
