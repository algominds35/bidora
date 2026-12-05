"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpLocal } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function SignupPage() {
  const [state, action, pending] = useActionState(signUpLocal, {});

  return (
    <Card>
      <CardHeader>
        <div className="mb-1 flex items-center gap-2">
          <CardTitle>Create your Bidora workspace</CardTitle>
          <Badge variant="outline">Local Dev Auth</Badge>
        </div>
        <CardDescription>
          Start organization onboarding with a firm name. You can finish UEI,
          disciplines, and office details next.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="fullName">Your name</Label>
            <Input id="fullName" name="fullName" required placeholder="Alex Rivera" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="orgName">Firm name</Label>
            <Input
              id="orgName"
              name="orgName"
              required
              placeholder="Northridge Collaborative"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@firm.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
            />
          </div>
          {state.error ? (
            <p className="text-sm text-red-700" role="alert">
              {state.error}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Creating…" : "Create account"}
          </Button>
        </form>
        <p className="mt-5 text-center text-sm text-[var(--charcoal)]/65">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-[var(--forest)] underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
