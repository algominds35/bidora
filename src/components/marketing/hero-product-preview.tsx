/**
 * Static marketing chrome matching the approved landing mockup.
 * Illustrative UI only — not live opportunity data.
 */
export function HeroProductPreview() {
  return (
    <div
      className="hero-product-preview relative mx-auto w-full max-w-[560px] origin-center select-none"
      aria-hidden
    >
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0c2a22] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.55)]">
        <div className="flex min-h-[340px] md:min-h-[400px]">
          {/* App sidebar */}
          <aside className="flex w-14 shrink-0 flex-col items-center gap-3 border-r border-white/10 bg-[#0a221c] py-4 md:w-16">
            <div className="mb-2 text-[10px] font-semibold tracking-tight text-white">
              B
            </div>
            {[
              { active: false, label: "Home" },
              { active: true, label: "Opp" },
              { active: false, label: "Pipe" },
              { active: false, label: "Intel" },
              { active: false, label: "Proj" },
              { active: false, label: "People" },
              { active: false, label: "Apps" },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex h-8 w-8 items-center justify-center rounded-md text-[9px] ${
                  item.active
                    ? "bg-[var(--mint)]/20 text-[var(--mint)]"
                    : "text-white/35"
                }`}
                title={item.label}
              >
                <span className="h-3.5 w-3.5 rounded-[3px] border border-current opacity-80" />
              </div>
            ))}
          </aside>

          {/* Main panel */}
          <div className="min-w-0 flex-1 bg-[#f7f8f7] p-3 text-[var(--charcoal)] md:p-4">
            <p className="text-[10px] text-[var(--muted)]">
              Opportunities <span className="mx-1">›</span> Opportunity Analysis
            </p>
            <h3 className="mt-1 text-[13px] font-semibold leading-snug md:text-[15px]">
              Naval Air Station Jacksonville – Engineering Services
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {["DoD", "Solicitation: N69450-26-R-0012", "Due: Feb 20, 2026", "A/E Services"].map(
                (t) => (
                  <span
                    key={t}
                    className="rounded border border-[var(--border)] bg-white px-1.5 py-0.5 text-[9px] text-[var(--muted)]"
                  >
                    {t}
                  </span>
                ),
              )}
            </div>

            <div className="mt-3 flex gap-3 border-b border-[var(--border)] text-[10px]">
              {["Analysis", "Requirements", "Matches", "SF 330", "Compliance"].map(
                (tab, i) => (
                  <span
                    key={tab}
                    className={`pb-1.5 ${
                      i === 0
                        ? "border-b-2 border-[var(--forest)] font-medium text-[var(--forest)]"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {tab}
                  </span>
                ),
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-[var(--border)] bg-white p-2.5">
                <p className="text-[10px] font-medium text-[var(--muted)]">
                  Qualification Fit
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="relative flex h-14 w-14 items-center justify-center">
                    <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90">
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
                    <span className="absolute text-[11px] font-semibold">92%</span>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--forest)]">
                      Strong Fit
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[9px] text-[var(--muted)]">
                      <li>✓ Meets key qualifications</li>
                      <li>✓ Relevant project experience</li>
                      <li>✓ Qualified personnel available</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-white p-2.5">
                <p className="text-[10px] font-medium text-[var(--muted)]">
                  Next Steps
                </p>
                <div className="mt-2 space-y-1.5">
                  <div className="rounded-md bg-[var(--forest)] px-2 py-1.5 text-center text-[10px] font-medium text-white">
                    Prepare SF 330
                  </div>
                  <p className="text-[9px] text-[var(--muted)]">
                    Review missing evidence
                  </p>
                  <p className="text-[9px] text-[var(--muted)]">
                    Finalize application package
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-white p-2.5">
                <p className="text-[10px] font-medium text-[var(--muted)]">
                  Recommended Projects
                </p>
                <ul className="mt-2 space-y-2">
                  <li className="flex items-center gap-2">
                    <span className="h-7 w-7 rounded bg-[#dbe8e2]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[10px] font-medium">
                        NAS Mayport – Facility Upgrades
                      </span>
                      <span className="text-[9px] text-[var(--muted)]">$4.2M</span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-7 w-7 rounded bg-[#dbe8e2]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[10px] font-medium">
                        NAS Jacksonville – Utilities Design
                      </span>
                      <span className="text-[9px] text-[var(--muted)]">$3.8M</span>
                    </span>
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[var(--border)] bg-white p-2.5">
                <p className="text-[10px] font-medium text-[var(--muted)]">
                  Recommended Personnel
                </p>
                <ul className="mt-2 space-y-2">
                  <li className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--forest)] text-[9px] font-medium text-white">
                      JD
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-medium">
                        John Davis, PE
                      </span>
                      <span className="text-[9px] text-[var(--muted)]">
                        Project Manager
                      </span>
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--forest)]/80 text-[9px] font-medium text-white">
                      SM
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[10px] font-medium">
                        Sarah Miller, PE
                      </span>
                      <span className="text-[9px] text-[var(--muted)]">
                        Civil Engineer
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
