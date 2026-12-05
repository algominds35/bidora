"use client";

import { useState } from "react";

/**
 * ROI calculator — customer-entered assumptions only.
 * No fabricated win rates, logos, or testimonials.
 */
export function RoiCalculator() {
  const [pursuitsPerYear, setPursuitsPerYear] = useState(24);
  const [hoursPerPursuit, setHoursPerPursuit] = useState(40);
  const [hourlyCost, setHourlyCost] = useState(95);
  const [hoursSavedPct, setHoursSavedPct] = useState(25);
  const [subscriptionMonthly, setSubscriptionMonthly] = useState(499);

  const hoursSaved =
    pursuitsPerYear * hoursPerPursuit * (hoursSavedPct / 100);
  const laborSaved = hoursSaved * hourlyCost;
  const annualSub = subscriptionMonthly * 12;
  const net = laborSaved - annualSub;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <Field
          label="Pursuits per year"
          value={pursuitsPerYear}
          onChange={setPursuitsPerYear}
          min={1}
          max={200}
        />
        <Field
          label="BD / proposal hours per pursuit"
          value={hoursPerPursuit}
          onChange={setHoursPerPursuit}
          min={1}
          max={400}
        />
        <Field
          label="Blended hourly cost (USD)"
          value={hourlyCost}
          onChange={setHourlyCost}
          min={20}
          max={400}
        />
        <Field
          label="Assumed hours saved with Bidora (%)"
          value={hoursSavedPct}
          onChange={setHoursSavedPct}
          min={1}
          max={80}
        />
        <Field
          label="Assumed subscription ($/mo)"
          value={subscriptionMonthly}
          onChange={setSubscriptionMonthly}
          min={0}
          max={5000}
        />
      </div>
      <div className="rounded-2xl border border-[var(--forest)]/15 bg-white/70 p-6">
        <p className="text-xs uppercase tracking-[0.15em] text-[var(--charcoal)]/50">
          Your assumptions → estimate
        </p>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt>Hours saved / year</dt>
            <dd className="font-medium">{Math.round(hoursSaved)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Labor value saved</dt>
            <dd className="font-medium">
              ${Math.round(laborSaved).toLocaleString("en-US")}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Subscription (annual)</dt>
            <dd className="font-medium">
              ${Math.round(annualSub).toLocaleString("en-US")}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-[var(--forest)]/10 pt-3 text-base">
            <dt className="text-[var(--forest)]">Net (your math)</dt>
            <dd className="font-[family-name:var(--font-display)] text-[var(--forest)]">
              ${Math.round(net).toLocaleString("en-US")}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-[var(--charcoal)]/55">
          Illustrative only from values you enter. Bidora does not claim
          guaranteed savings, win rates, or customer logos.
        </p>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
}) {
  return (
    <label className="block text-sm">
      <span className="text-[var(--charcoal)]/70">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="mt-1 h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3"
      />
    </label>
  );
}
