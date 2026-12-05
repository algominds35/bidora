"use client";

import { useActionState } from "react";
import { completeOnboarding } from "@/lib/auth/actions";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OnboardingPage() {
  const [state, action, pending] = useActionState(completeOnboarding, {});

  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-10">
      <div className="mb-8">
        <BidoraLogo size="lg" showTagline href="/overview" />
      </div>
      <Card className="animate-fade-up">
        <CardHeader>
          <CardTitle>Set up your firm</CardTitle>
          <CardDescription>
            Organization onboarding — firm profile fields used later for SF 330
            Part II and opportunity matching. You can refine these in Settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orgName">Legal / display firm name</Label>
              <Input id="orgName" name="orgName" required placeholder="Northridge Collaborative" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="uei">SAM UEI (optional)</Label>
              <Input id="uei" name="uei" placeholder="12-character UEI" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="city">HQ city</Label>
                <Input id="city" name="city" placeholder="Denver" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State</Label>
                <Input id="state" name="state" placeholder="CO" maxLength={2} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="disciplines">Disciplines (comma-separated)</Label>
              <Input
                id="disciplines"
                name="disciplines"
                placeholder="architecture, civil, structural, mep"
              />
            </div>
            {state.error ? (
              <p className="text-sm text-red-700" role="alert">
                {state.error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Saving…" : "Finish onboarding"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
