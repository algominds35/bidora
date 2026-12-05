import Link from "next/link";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { enterDemoWorkspace } from "@/lib/auth/actions";
import { BRAND } from "@/lib/constants";
import { integrationStatus } from "@/lib/auth/config";

export default function MarketingHomePage() {
  const status = integrationStatus();

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-[var(--mint)]/30 blur-3xl animate-soft-pulse" />
        <div className="absolute right-0 top-0 h-[28rem] w-[28rem] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22 viewBox=%220 0 80 80%22><path d=%22M0 80L80 0M-20 20L20 -20M60 100L100 60%22 stroke=%22%23102F29%22 stroke-opacity=%220.06%22 stroke-width=%221%22 fill=%22none%22/></svg>')] opacity-80" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <BidoraLogo size="md" />
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-sm font-medium text-[var(--charcoal)]/80 hover:text-[var(--forest)]"
          >
            Sign in
          </Link>
          <Link href="/signup">
            <Button size="sm">Start free</Button>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-6xl gap-10 px-6 pb-20 pt-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-16">
        <section className="animate-fade-up">
          <Badge variant="mint" className="mb-4">
            US A/E public procurement
          </Badge>
          <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] tracking-tight text-[var(--forest)] md:text-6xl">
            {BRAND.name}
          </h1>
          <p className="mt-3 font-[family-name:var(--font-display)] text-2xl text-[var(--charcoal)]/80 md:text-3xl">
            {BRAND.tagline}
          </p>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--charcoal)]/70">
            Discover SAM.gov and invited RFPs, run documented Go/No-Go, and
            assemble SF 330 packages from your firm&apos;s project and people
            library — with source-linked AI drafts.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/signup">
              <Button size="lg">Create your workspace</Button>
            </Link>
            <form action={enterDemoWorkspace}>
              <Button type="submit" variant="outline" size="lg">
                Open demo workspace
              </Button>
            </form>
          </div>
          <p className="mt-4 text-xs text-[var(--charcoal)]/55">
            Auth: {status.authMode === "local" ? "Local Dev Auth (no Supabase keys)" : "Supabase"} ·
            DB: SQLite local fallback · Stripe/SAM.gov blocked until credentials set
          </p>
        </section>

        <section className="animate-fade-up-delay relative min-h-[320px] overflow-hidden rounded-2xl border border-[var(--forest)]/10 bg-[var(--forest)] p-6 text-[var(--cloud)] shadow-xl">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(156,230,184,0.35),transparent_45%)]" />
          <div className="relative space-y-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--mint)]">
              Pipeline preview
            </p>
            <h2 className="font-[family-name:var(--font-display)] text-2xl">
              One workspace for discovery → decision → package
            </h2>
            <ul className="space-y-3 text-sm text-[var(--cloud)]/85">
              <li className="rounded-lg bg-white/5 px-3 py-2">Opportunities inbox with stages</li>
              <li className="rounded-lg bg-white/5 px-3 py-2">Past-performance completeness</li>
              <li className="rounded-lg bg-white/5 px-3 py-2">SF 330 package drafts</li>
              <li className="rounded-lg bg-white/5 px-3 py-2">Multi-tenant org + RBAC</li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
