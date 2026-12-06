import Link from "next/link";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { enterDemoWorkspace } from "@/lib/auth/actions";
import { BRAND } from "@/lib/constants";
import { PLANS } from "@/lib/billing/plans";
import { RoiCalculator } from "@/components/marketing/roi-calculator";
import { DemoRequestForm } from "@/components/marketing/demo-request-form";

const PILLARS = [
  {
    title: "Discover more.",
    outcome:
      "Surface the right government opportunities for your A/E practice — before your competitors settle the short list.",
    proof:
      "Nationwide SAM.gov discovery tuned for architecture and engineering pursuits, organized into a shared pipeline.",
  },
  {
    title: "Qualify faster.",
    outcome:
      "Know whether a pursuit is worth the hours — with requirements, fit, and gaps grounded in your firm’s verified library.",
    proof:
      "Bidora Intelligence extracts solicitation requirements with citations, recommends matching projects and people, and drafts evidence-based Go/No-Go assessments.",
  },
  {
    title: "Bid smarter.",
    outcome:
      "Move from decision to a compliant package without rebuilding the same SF 330 from scratch every time.",
    proof:
      "Application preparation pulls from recommended library matches into SF 330 drafts, compliance review, and versioned export — never inventing signatures or qualifications.",
  },
] as const;

export default function MarketingHomePage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--cloud)]">
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <BidoraLogo size="md" tone="onDark" />
          <nav className="hidden items-center gap-7 text-[13px] text-white/75 md:flex">
            <a href="#pillars" className="hover:text-white">
              Product
            </a>
            <a href="#intelligence" className="hover:text-white">
              Intelligence
            </a>
            <a href="#demo" className="hover:text-white">
              Demo
            </a>
            <a href="#pricing" className="hover:text-white">
              Pricing
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden text-[13px] font-medium text-white/80 hover:text-white sm:inline"
            >
              Sign in
            </Link>
            <a href="#demo">
              <Button
                size="sm"
                className="bg-[var(--mint)] text-[var(--forest)] hover:bg-white"
              >
                {BRAND.primaryCta}
              </Button>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero — one composition: brand, headline, support, CTA, full-bleed visual */}
        <section className="relative isolate min-h-[100svh] overflow-hidden text-white">
          <div
            aria-hidden
            className="hero-visual-pan absolute inset-0 origin-center"
            style={{
              backgroundImage: [
                "radial-gradient(ellipse 80% 60% at 70% 40%, rgba(156,230,184,0.22), transparent 55%)",
                "radial-gradient(ellipse 50% 40% at 15% 80%, rgba(18,56,45,0.9), transparent 50%)",
                "linear-gradient(145deg, #0a241c 0%, #12382d 42%, #1a4a3a 68%, #0f2a22 100%)",
              ].join(","),
            }}
          />
          {/* Atmospheric architectural plane — elevation grid, not a card collage */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.09) 1px, transparent 1px)",
              backgroundSize: "72px 72px",
              maskImage:
                "radial-gradient(ellipse 70% 65% at 75% 45%, black 20%, transparent 75%)",
            }}
          />
          <div
            aria-hidden
            className="hero-glow pointer-events-none absolute -right-24 top-24 h-[28rem] w-[28rem] rounded-full bg-[var(--mint)]/20 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-[var(--cloud)] to-transparent"
          />

          <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-end px-6 pb-24 pt-32 md:justify-center md:pb-28 md:pt-28">
            <div className="max-w-3xl">
              <p className="animate-fade-up font-display text-[clamp(2.75rem,8vw,5.5rem)] font-semibold leading-[0.92] tracking-tight text-white">
                {BRAND.name}
              </p>
              <h1 className="animate-fade-up-delay mt-6 max-w-2xl font-display text-[clamp(1.65rem,3.6vw,2.75rem)] font-medium leading-[1.15] tracking-tight text-white">
                {BRAND.tagline}
              </h1>
              <p className="animate-fade-up-delay-2 mt-5 max-w-xl text-[15px] leading-relaxed text-white/75 md:text-base">
                {BRAND.description}
              </p>
              <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap items-center gap-3">
                <a href="#demo">
                  <Button
                    size="lg"
                    className="h-11 bg-[var(--mint)] px-5 text-[14px] text-[var(--forest)] hover:bg-white"
                  >
                    {BRAND.primaryCta}
                  </Button>
                </a>
                <form action={enterDemoWorkspace}>
                  <Button
                    type="submit"
                    variant="outline"
                    size="lg"
                    className="h-11 border-white/25 bg-transparent px-5 text-[14px] text-white hover:bg-white/10"
                  >
                    Explore the product
                  </Button>
                </form>
              </div>
              <p className="animate-fade-up-delay-2 mt-5 text-[12px] text-white/55">
                Built for {BRAND.audience}.
              </p>
            </div>
          </div>
        </section>

        {/* Pillars */}
        <section id="pillars" className="relative z-10 border-t border-[var(--border)] bg-[var(--cloud)] py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="section-label text-[var(--forest)]">
                Three outcomes
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
                {BRAND.pillars.join(" ")}
              </h2>
              <p className="mt-3 text-[15px] text-[var(--charcoal)]/65">
                {BRAND.intelligenceLine} Commercial results — not another
                dashboard of disconnected tools.
              </p>
            </div>

            <div className="mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
              {PILLARS.map((pillar) => (
                <div key={pillar.title} className="space-y-3">
                  <h3 className="font-display text-xl font-semibold text-[var(--forest)]">
                    {pillar.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-[var(--charcoal)]/80">
                    {pillar.outcome}
                  </p>
                  <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                    {pillar.proof}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Intelligence */}
        <section
          id="intelligence"
          className="relative z-10 overflow-hidden border-t border-[var(--border)] bg-[var(--forest)] py-20 text-white md:py-28"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                "radial-gradient(ellipse 60% 50% at 20% 30%, rgba(156,230,184,0.35), transparent 60%)",
            }}
          />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-6 md:grid-cols-[1.1fr_0.9fr] md:items-end">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--mint)]">
                Bidora Intelligence
              </p>
              <h2 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
                Your pursuit team, accelerated — without fabricated answers.
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/75">
                Intelligence reads the solicitation, maps it to your verified
                projects and people, and prepares the next step of the package.
                Missing firm information shows as missing evidence — never an
                automatic fail dressed up as a score.
              </p>
            </div>
            <ul className="space-y-5 text-[14px] text-white/85">
              {[
                "Requirements pulled from the notice — with source citations",
                "Project and personnel recommendations from your library",
                "Evidence-based qualification assessments for Go/No-Go",
                "SF 330 preparation connected to compliance review and export",
              ].map((line) => (
                <li
                  key={line}
                  className="border-l-2 border-[var(--mint)] pl-4 leading-relaxed"
                >
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Audience / trust */}
        <section className="relative z-10 border-t border-[var(--border)] bg-white py-20 md:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
                Designed for American A/E firms that live in QBS.
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-[var(--charcoal)]/70">
                Principals, BD leads, and proposal managers spend too many hours
                hunting notices, re-checking eligibility, and rebuilding SF 330
                packages. Bidora keeps institutional memory in one place so
                pursuits keep moving when key people are in the field.
              </p>
            </div>
            <div className="mt-12 grid gap-8 sm:grid-cols-3">
              {[
                {
                  title: "Fewer dead-end pursuits",
                  body: "Qualify against real solicitation language and your own library before you burn proposal hours.",
                },
                {
                  title: "Faster package starts",
                  body: "Begin SF 330 drafts from recommended projects and people — then review, approve, and export.",
                },
                {
                  title: "Honest automation",
                  body: "When a public attachment cannot be retrieved, upload manually. Bidora never invents credentials or signatures.",
                },
              ].map((item) => (
                <div key={item.title} className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[var(--forest)]">
                    {item.title}
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[var(--charcoal)]/65">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo CTA */}
        <section
          id="demo"
          className="relative z-10 border-t border-[var(--border)] bg-[var(--cloud)] py-20 md:py-28"
        >
          <div className="mx-auto grid max-w-6xl gap-12 px-6 md:grid-cols-[0.95fr_1.05fr] md:items-start">
            <div>
              <p className="section-label text-[var(--forest)]">Personal demo</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
                {BRAND.primaryCta}
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-[var(--charcoal)]/65">
                See Bidora on pursuits that matter to your firm — discovery,
                qualification, and application prep in one working session.
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-8">
              <DemoRequestForm />
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="relative z-10 border-t border-[var(--border)] bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
              Plans for growing pursuit teams
            </h2>
            <p className="mt-3 max-w-xl text-[15px] text-[var(--charcoal)]/65">
              Start where you are. Checkout only runs when billing is connected —
              never a fake charge.
            </p>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {PLANS.map((plan) => (
                <div
                  key={plan.key}
                  className="flex flex-col border border-[var(--border)] bg-[var(--cloud)]/60 p-6"
                >
                  <h3 className="font-display text-2xl font-semibold text-[var(--forest)]">
                    {plan.name}
                  </h3>
                  <p className="mt-2 text-3xl font-medium text-[var(--charcoal)]">
                    {plan.monthlyUsd == null
                      ? "Custom"
                      : `$${plan.monthlyUsd}`}
                    {plan.monthlyUsd != null ? (
                      <span className="text-sm font-normal text-[var(--muted)]">
                        /mo
                      </span>
                    ) : null}
                  </p>
                  <ul className="mt-6 flex-1 space-y-2 text-[13px] text-[var(--charcoal)]/70">
                    {plan.highlights.map((h) => (
                      <li key={h}>· {h}</li>
                    ))}
                  </ul>
                  <a href="#demo" className="mt-6">
                    <Button className="w-full" variant="secondary">
                      {BRAND.primaryCta}
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ROI — interactive only */}
        <section id="roi" className="relative z-10 border-t border-[var(--border)] bg-[var(--forest)]/5 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
              Model your own hours back
            </h2>
            <p className="mt-3 max-w-xl text-[15px] text-[var(--charcoal)]/65">
              Enter your pursuit volume and labor assumptions. Results are your
              math — Bidora does not invent customer ROI claims.
            </p>
            <div className="mt-10">
              <RoiCalculator />
            </div>
          </div>
        </section>

        <footer className="relative z-10 border-t border-[var(--border)] bg-white py-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-[13px] text-[var(--muted)]">
            <BidoraLogo size="sm" />
            <p>
              © {new Date().getFullYear()} Bidora · For American architecture
              &amp; engineering firms
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}
