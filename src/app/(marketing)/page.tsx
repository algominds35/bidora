import Link from "next/link";
import { BidoraLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { UsFlag } from "@/components/ui/us-flag";
import { enterDemoWorkspace } from "@/lib/auth/actions";
import { BRAND } from "@/lib/constants";
import { PLANS } from "@/lib/billing/plans";
import { RoiCalculator } from "@/components/marketing/roi-calculator";
import { DemoRequestForm } from "@/components/marketing/demo-request-form";
import { HeroProductPreview } from "@/components/marketing/hero-product-preview";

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

const HERO_FEATURES = [
  {
    title: "Discover more",
    subtitle: "opportunities",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="12" cy="12" r="7.25" />
        <circle cx="12" cy="12" r="2.75" />
        <path d="M12 3v2.25M12 18.75V21M3 12h2.25M18.75 12H21" />
      </svg>
    ),
  },
  {
    title: "Qualify faster",
    subtitle: "with your expertise",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="3.5" y="3.5" width="10" height="10" rx="1.5" />
        <rect x="10.5" y="10.5" width="10" height="10" rx="1.5" />
      </svg>
    ),
  },
  {
    title: "Prepare applications",
    subtitle: "with confidence",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M7 3.5h6.5L18 8v12.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
        <path d="M13.5 3.5V8H18M9 13.5l2 2 4-4" />
      </svg>
    ),
  },
] as const;

export default function MarketingHomePage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--cloud)]">
      <main>
        {/* Single HTML hero — no screenshot image (sharp + clickable) */}
        <section className="relative isolate min-h-[100svh] overflow-hidden bg-[#12382d] text-white">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: [
                "radial-gradient(ellipse 50% 55% at 78% 42%, rgba(156,230,184,0.16), transparent 58%)",
                "radial-gradient(ellipse 40% 35% at 12% 85%, rgba(0,0,0,0.22), transparent 55%)",
                "linear-gradient(160deg, #0d2b22 0%, #12382d 45%, #164536 100%)",
              ].join(","),
            }}
          />

          <header className="relative z-20">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8 lg:px-10">
              <BidoraLogo size="md" tone="onDark" />
              <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 text-[13px] text-white/80 lg:flex">
                <a href="#pillars" className="transition hover:text-white">
                  Product
                </a>
                <a href="#intelligence" className="transition hover:text-white">
                  Intelligence
                </a>
                <a href="#demo" className="transition hover:text-white">
                  Demo
                </a>
                <a href="#pricing" className="transition hover:text-white">
                  Pricing
                </a>
              </nav>
              <div className="flex items-center gap-3 sm:gap-4">
                <Link
                  href="/login"
                  className="hidden text-[13px] font-medium text-white/85 transition hover:text-white sm:inline"
                >
                  Sign in
                </Link>
                <a href="#demo">
                  <Button
                    size="sm"
                    className="h-9 rounded-md bg-[#b8f0c8] px-3.5 text-[12px] font-semibold text-[#12382d] hover:bg-white"
                  >
                    Book your personal demo
                  </Button>
                </a>
              </div>
            </div>
          </header>

          <div className="relative z-10 mx-auto grid max-w-[1400px] items-center gap-8 px-5 pb-16 pt-6 md:px-8 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.22fr)] lg:gap-4 lg:px-8 lg:pb-16 lg:pt-8">
            <div className="animate-fade-up max-w-xl lg:pr-2">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/20 bg-black/20 px-3 py-1.5">
                <UsFlag className="h-3 w-[18px] shrink-0" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/90">
                  AI procurement software for architecture &amp; engineering
                  firms
                </span>
              </div>

              <h1 className="mt-6 font-display text-[clamp(2.15rem,4.2vw,3.5rem)] font-semibold leading-[1.06] tracking-tight">
                <span className="text-white">Win more government contracts.</span>{" "}
                <span className="text-[#b8f0c8]">Spend less time bidding.</span>
              </h1>

              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/80 md:text-[16px]">
                Bidora finds the right government contracts, evaluates your
                firm&apos;s qualifications and automates the preparation of your
                applications — all in one intelligent procurement platform for
                American architecture and engineering firms.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href="#demo">
                  <Button
                    size="lg"
                    className="h-11 rounded-md bg-[#b8f0c8] px-5 text-[14px] font-semibold text-[#12382d] hover:bg-white"
                  >
                    Book your personal demo
                  </Button>
                </a>
                <form action={enterDemoWorkspace}>
                  <Button
                    type="submit"
                    size="lg"
                    className="h-11 rounded-md border border-white/40 bg-transparent px-5 text-[14px] font-medium text-white hover:bg-white/10"
                  >
                    Explore the product
                  </Button>
                </form>
              </div>

              <div className="mt-12 grid gap-6 sm:grid-cols-3">
                {HERO_FEATURES.map((f) => (
                  <div key={f.title} className="flex items-start gap-3">
                    <span className="mt-0.5 text-white/90">{f.icon}</span>
                    <div>
                      <p className="text-[13px] font-semibold text-white">
                        {f.title}
                      </p>
                      <p className="text-[12px] text-white/60">{f.subtitle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="animate-fade-up-delay relative min-w-0 lg:-mr-8 lg:min-h-[540px] lg:pt-6 xl:-mr-16">
              <div className="lg:absolute lg:inset-x-0 lg:bottom-0 lg:top-8 lg:flex lg:items-center lg:right-[-8%]">
                <HeroProductPreview />
              </div>
            </div>
          </div>
        </section>

        <section
          id="pillars"
          className="relative z-10 border-t border-[var(--border)] bg-[var(--cloud)] py-20 md:py-28"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="section-label text-[var(--forest)]">Three outcomes</p>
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

        <section
          id="demo"
          className="relative z-10 border-t border-[var(--border)] bg-[var(--cloud)] py-20 md:py-28"
        >
          <div className="mx-auto grid max-w-6xl gap-12 px-6 md:grid-cols-[0.95fr_1.05fr] md:items-start">
            <div>
              <p className="section-label text-[var(--forest)]">Personal demo</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[var(--forest)] md:text-4xl">
                Book your personal demo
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

        <section
          id="pricing"
          className="relative z-10 border-t border-[var(--border)] bg-white py-20"
        >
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
                      Book your personal demo
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="roi"
          className="relative z-10 border-t border-[var(--border)] bg-[var(--forest)]/5 py-20"
        >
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
