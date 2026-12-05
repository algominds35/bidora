import Link from "next/link";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { enterDemoWorkspace } from "@/lib/auth/actions";
import { BRAND } from "@/lib/constants";
import { integrationStatus } from "@/lib/auth/config";
import { PLANS } from "@/lib/billing/plans";
import { RoiCalculator } from "@/components/marketing/roi-calculator";

export default function MarketingHomePage() {
  const status = integrationStatus();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--cloud)]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-[var(--mint)]/30 blur-3xl animate-soft-pulse" />
        <div className="absolute right-0 top-0 h-[28rem] w-[28rem] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2280%22 height=%2280%22 viewBox=%220 0 80 80%22><path d=%22M0 80L80 0M-20 20L20 -20M60 100L100 60%22 stroke=%22%23102F29%22 stroke-opacity=%220.06%22 stroke-width=%221%22 fill=%22none%22/></svg>')] opacity-80" />
        <div className="absolute inset-x-0 top-0 h-[70vh] bg-[radial-gradient(ellipse_at_top,_rgba(16,47,41,0.08),_transparent_55%)]" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <BidoraLogo size="md" />
        <nav className="hidden items-center gap-6 text-sm md:flex">
          <a href="#product" className="text-[var(--charcoal)]/70 hover:text-[var(--forest)]">
            Product
          </a>
          <a href="#pricing" className="text-[var(--charcoal)]/70 hover:text-[var(--forest)]">
            Pricing
          </a>
          <a href="#roi" className="text-[var(--charcoal)]/70 hover:text-[var(--forest)]">
            ROI
          </a>
        </nav>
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

      <main>
        {/* Hero — brand first, one CTA group, one visual plane */}
        <section className="relative z-10 mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-10 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-16">
          <div className="animate-fade-up">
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
              One workspace for SAM.gov discovery, documented Go/No-Go, and SF
              330 packages built from your verified project and people library.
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
              Auth:{" "}
              {status.authMode === "local"
                ? "Local Dev Auth (no Supabase keys)"
                : "Supabase"}{" "}
              · Stripe/SAM/AI/Email show honest connection states — never faked.
            </p>
          </div>

          <div className="animate-fade-up-delay relative min-h-[340px] overflow-hidden rounded-none md:rounded-2xl border border-[var(--forest)]/10 bg-[var(--forest)] p-6 text-[var(--cloud)] shadow-xl md:min-h-[380px]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(156,230,184,0.35),transparent_45%)]" />
            <div className="relative flex h-full flex-col justify-between space-y-6">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--mint)]">
                  Built for QBS
                </p>
                <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl leading-tight">
                  Discover → decide → deliver qualifications
                </h2>
              </div>
              <ul className="space-y-3 text-sm text-[var(--cloud)]/90">
                <li className="border-l-2 border-[var(--mint)] pl-3">
                  Pipeline Kanban with owners & deadlines
                </li>
                <li className="border-l-2 border-[var(--mint)] pl-3">
                  Completeness-scored past performance
                </li>
                <li className="border-l-2 border-[var(--mint)] pl-3">
                  SF 330 drafts — no invented signatures
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section id="product" className="relative z-10 border-t border-[var(--forest)]/10 bg-white/40 py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-6">
            <div className="max-w-2xl">
              <h2 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)] md:text-4xl">
                From scattered portals to a shared pursuit system
              </h2>
              <p className="mt-3 text-[var(--charcoal)]/65">
                Bidora keeps institutional memory in one place so BD does not
                stall when a key person is out.
              </p>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {[
                {
                  title: "Opportunities",
                  body: "SAM.gov adapters, invited RFPs, amendments, and stage ownership.",
                },
                {
                  title: "Library",
                  body: "Projects and resumes with completeness gaps and human review queues.",
                },
                {
                  title: "Packages",
                  body: "SF 330 Part I/II, compliance matrix, human approve, versioned export.",
                },
              ].map((item) => (
                <div key={item.title} className="space-y-2">
                  <h3 className="font-[family-name:var(--font-display)] text-xl text-[var(--forest)]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--charcoal)]/65">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="relative z-10 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)] md:text-4xl">
              Starter, Pro, Enterprise
            </h2>
            <p className="mt-3 max-w-xl text-[var(--charcoal)]/65">
              Configurable list prices. Checkout runs only when Stripe keys and
              price IDs are present — no fake billing buttons that pretend to
              charge.
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {PLANS.map((plan) => (
                <div
                  key={plan.key}
                  className="flex flex-col border border-[var(--forest)]/15 bg-white/70 p-6"
                >
                  <h3 className="font-[family-name:var(--font-display)] text-2xl text-[var(--forest)]">
                    {plan.name}
                  </h3>
                  <p className="mt-2 text-3xl font-medium text-[var(--charcoal)]">
                    {plan.monthlyUsd == null
                      ? "Custom"
                      : `$${plan.monthlyUsd}`}
                    {plan.monthlyUsd != null ? (
                      <span className="text-sm font-normal text-[var(--charcoal)]/55">
                        /mo
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-xs text-[var(--charcoal)]/50">
                    {plan.seatsIncluded}+ seats typical
                  </p>
                  <ul className="mt-6 flex-1 space-y-2 text-sm text-[var(--charcoal)]/70">
                    {plan.highlights.map((h) => (
                      <li key={h}>· {h}</li>
                    ))}
                  </ul>
                  <Link href="/signup" className="mt-6">
                    <Button className="w-full" variant="secondary">
                      Start with {plan.name}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="roi" className="relative z-10 border-t border-[var(--forest)]/10 bg-[var(--forest)]/5 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-[family-name:var(--font-display)] text-3xl text-[var(--forest)] md:text-4xl">
              ROI calculator
            </h2>
            <p className="mt-3 max-w-xl text-[var(--charcoal)]/65">
              Enter your own pursuit volume and labor assumptions. Results are
              your math — Bidora does not fabricate customer claims.
            </p>
            <div className="mt-10">
              <RoiCalculator />
            </div>
          </div>
        </section>

        <footer className="relative z-10 border-t border-[var(--forest)]/10 py-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-sm text-[var(--charcoal)]/55">
            <BidoraLogo size="sm" showTagline />
            <p>© {new Date().getFullYear()} Bidora · US A/E procurement</p>
          </div>
        </footer>
      </main>
    </div>
  );
}
