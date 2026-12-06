/**
 * Crisp HTML product chrome for the marketing hero (not a scaled screenshot).
 * Illustrative UI only — sample labels for layout fidelity.
 */
export function HeroProductPreview() {
  return (
    <div className="hero-product-preview relative w-full select-none" aria-hidden>
      <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b241d] shadow-[0_45px_90px_-24px_rgba(0,0,0,0.65)] ring-1 ring-black/20">
        <div className="flex min-h-[420px]">
          <aside className="flex w-[4.25rem] shrink-0 flex-col items-center gap-2.5 border-r border-white/10 bg-[#081c17] py-5">
            <div className="mb-3 font-display text-[13px] font-semibold tracking-tight text-white">
              Bidora
            </div>
            {[
              false,
              true,
              false,
              false,
              false,
              false,
              false,
            ].map((active, i) => (
              <div
                key={i}
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  active
                    ? "bg-[var(--mint)]/18 text-[var(--mint)]"
                    : "text-white/30"
                }`}
              >
                <span className="block h-4 w-4 rounded-[4px] border border-current" />
              </div>
            ))}
          </aside>

          <div className="min-w-0 flex-1 bg-[#f4f6f5] p-4 text-[var(--charcoal)] sm:p-5">
            <p className="text-[11px] text-[var(--muted)]">
              Opportunities <span className="mx-1 text-[var(--border)]">›</span>{" "}
              Opportunity Analysis
            </p>
            <h3 className="mt-1.5 text-[15px] font-semibold leading-snug tracking-tight sm:text-[17px]">
              Naval Air Station Jacksonville – Engineering Services
            </h3>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[
                "DoD",
                "Solicitation: N69450-26-R-0012",
                "Due: Feb 20, 2026",
                "A/E Services",
              ].map((t) => (
                <span
                  key={t}
                  className="rounded-md border border-[var(--border)] bg-white px-2 py-0.5 text-[10px] text-[var(--muted)]"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="mt-4 flex gap-4 border-b border-[var(--border)] text-[11px]">
              {["Analysis", "Requirements", "Matches", "SF 330", "Compliance"].map(
                (tab, i) => (
                  <span
                    key={tab}
                    className={`pb-2 ${
                      i === 0
                        ? "border-b-2 border-[var(--forest)] font-semibold text-[var(--forest)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {tab}
                  </span>
                ),
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border)] bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-[var(--muted)]">
                  Qualification Fit
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                    <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
                      <circle
                        cx="18"
                        cy="18"
                        r="15"
                        fill="none"
                        stroke="#e4e4e7"
                        strokeWidth="3"
                      />
                      <circle
                        cx="18"
                        cy="18"
                        r="15"
                        fill="none"
                        stroke="#12382d"
                        strokeWidth="3"
                        strokeDasharray={`${92 * 0.942} 94.2`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-[13px] font-semibold tabular-nums">
                      92%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[var(--forest)]">
                      Strong Fit
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[10px] leading-snug text-[var(--muted)]">
                      <li>✓ Meets key qualifications</li>
                      <li>✓ Relevant project experience</li>
                      <li>✓ Qualified personnel available</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-[var(--muted)]">
                  Next Steps
                </p>
                <div className="mt-2.5 space-y-2">
                  <div className="rounded-md bg-[var(--forest)] px-2.5 py-2 text-center text-[11px] font-semibold text-white">
                    Prepare SF 330
                  </div>
                  <p className="text-[10px] text-[var(--muted)]">
                    Review missing evidence
                  </p>
                  <p className="text-[10px] text-[var(--muted)]">
                    Finalize application package
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-[var(--muted)]">
                  Recommended Projects
                </p>
                <ul className="mt-2.5 space-y-2.5">
                  <li className="flex items-center gap-2.5">
                    <span className="h-8 w-8 shrink-0 rounded-md bg-gradient-to-br from-[#c5d9d0] to-[#8fb5a4]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-medium">
                        NAS Mayport – Facility Upgrades
                      </span>
                      <span className="text-[10px] text-[var(--muted)]">
                        $4.2M · 2023
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="h-8 w-8 shrink-0 rounded-md bg-gradient-to-br from-[#d5e0ea] to-[#8fa4b8]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-medium">
                        NAS Jacksonville – Utilities Design
                      </span>
                      <span className="text-[10px] text-[var(--muted)]">
                        $3.8M · 2022
                      </span>
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-white p-3 shadow-sm">
                <p className="text-[11px] font-medium text-[var(--muted)]">
                  Recommended Personnel
                </p>
                <ul className="mt-2.5 space-y-2.5">
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--forest)] text-[10px] font-semibold text-white">
                      JD
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-medium">
                        John Davis, PE
                      </span>
                      <span className="text-[10px] text-[var(--muted)]">
                        Project Manager · 14 yrs
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1a4a3a] text-[10px] font-semibold text-white">
                      SM
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-medium">
                        Sarah Miller, PE
                      </span>
                      <span className="text-[10px] text-[var(--muted)]">
                        Civil Engineer · 11 yrs
                      </span>
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
