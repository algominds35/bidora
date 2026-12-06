"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Personal demo booking — opens a prefilled mailto when no sales CRM is wired.
 * Never invents calendar availability.
 */
export function DemoRequestForm() {
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const name = String(fd.get("name") || "").trim();
        const firm = String(fd.get("firm") || "").trim();
        const email = String(fd.get("email") || "").trim();
        const role = String(fd.get("role") || "").trim();
        if (!name || !email || !firm) return;

        startTransition(() => {
          const subject = encodeURIComponent(
            `Bidora personal demo — ${firm}`,
          );
          const body = encodeURIComponent(
            [
              `Name: ${name}`,
              `Firm: ${firm}`,
              `Email: ${email}`,
              `Role: ${role || "(not specified)"}`,
              "",
              "I'd like to book a personal demo of Bidora for our A/E firm.",
            ].join("\n"),
          );
          window.location.href = `mailto:demo@bidora.com?subject=${subject}&body=${body}`;
          setSent(true);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="demo-name">Your name</Label>
          <Input id="demo-name" name="name" required autoComplete="name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-email">Work email</Label>
          <Input
            id="demo-email"
            name="email"
            type="email"
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-firm">Firm name</Label>
          <Input id="demo-firm" name="firm" required autoComplete="organization" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-role">Role</Label>
          <Input
            id="demo-role"
            name="role"
            placeholder="Principal, BD Lead, Proposal Manager…"
            autoComplete="organization-title"
          />
        </div>
      </div>
      <Button type="submit" size="lg" disabled={pending} className="min-w-[12rem]">
        {pending ? "Opening…" : "Book your personal demo"}
      </Button>
      {sent ? (
        <p className="text-[13px] text-[var(--muted)]">
          Your email client should open with a prefilled request. If it does not,
          write us at{" "}
          <a className="underline" href="mailto:demo@bidora.com">
            demo@bidora.com
          </a>
          .
        </p>
      ) : (
        <p className="text-[13px] text-[var(--muted)]">
          Built for American architecture and engineering firms pursuing federal
          and public work.
        </p>
      )}
    </form>
  );
}
