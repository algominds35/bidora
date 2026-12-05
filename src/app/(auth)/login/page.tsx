"use client";

import Link from "next/link";
import { useActionState } from "react";
import { enterDemoWorkspace, signInLocal } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signInLocal, {});

  return (
    <Card>
      <CardHeader>
        <div className="mb-1 flex items-center gap-2">
          <CardTitle>Sign in</CardTitle>
          <Badge variant="outline">Local Dev Auth</Badge>
        </div>
        <CardDescription>
          Supabase keys are not required for Phase 1. This path stores accounts
          in the local database and is clearly labeled for development.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form action={action} className="space-y-4">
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
              autoComplete="current-password"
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
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="rounded-lg border border-dashed border-[var(--forest)]/20 bg-[var(--cloud)] px-3 py-3 text-xs text-[var(--charcoal)]/70">
          <p className="font-medium text-[var(--charcoal)]">Demo credentials</p>
          <p className="mt-1">demo@bidora.local / demo-password-123</p>
          <form action={enterDemoWorkspace} className="mt-2">
            <Button type="submit" variant="secondary" size="sm">
              Enter demo workspace
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-[var(--charcoal)]/65">
          No account?{" "}
          <Link href="/signup" className="font-medium text-[var(--forest)] underline-offset-2 hover:underline">
            Create a firm workspace
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
