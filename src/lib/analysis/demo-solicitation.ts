/** Synthetic VA medical A/E solicitation text for offline Core Eight demos. */
export const DEMO_SOLICITATION_TEXT = `
SOLICITATION (SYNTHETIC DEMO — NOT LIVE SAM.GOV)
Department of Veterans Affairs — A/E Services Regional Medical Center Modernization
NAICS 541310 · PSC C211 · Location: Denver, CO

1. MINIMUM REQUIREMENTS (KNOCKOUT)
Offerors shall be registered in SAM.gov with an active Unique Entity ID at the time of submission.
The firm must hold professional liability insurance covering A/E services.
Key personnel must include a registered architect (RA) licensed in Colorado.
Past performance must include at least one comparable healthcare project completed within 10 years.

2. EVALUATION FACTORS
Evaluation factors for this qualifications-based selection (Brooks Act / SF 330) include:
(a) Professional qualifications of the firm and key personnel.
(b) Specialized experience and technical competence in medical facility modernization.
(c) Capacity to accomplish the work in the required time.
(d) Past performance on contracts with government agencies.

3. SUBMISSION INSTRUCTIONS
Offerors shall submit SF 330 Part I and Part II. Page limit for Section H is 10 pages.
Response deadline is stated on the cover notice. Late submissions shall not be considered.

4. SET-ASIDE
This solicitation is unrestricted; small business participation is encouraged.
`.trim();

export const DEMO_SEEDED_REQUIREMENTS = [
  {
    category: "eligibility",
    label: "Active SAM.gov UEI required",
    detail:
      "Offerors shall be registered in SAM.gov with an active Unique Entity ID at the time of submission.",
    isKnockout: true,
    citationText:
      "Offerors shall be registered in SAM.gov with an active Unique Entity ID at the time of submission.",
    confidence: 0.9,
  },
  {
    category: "eligibility",
    label: "Professional liability insurance",
    detail:
      "The firm must hold professional liability insurance covering A/E services.",
    isKnockout: true,
    citationText:
      "The firm must hold professional liability insurance covering A/E services.",
    confidence: 0.9,
  },
  {
    category: "personnel",
    label: "Colorado RA on key personnel",
    detail:
      "Key personnel must include a registered architect (RA) licensed in Colorado.",
    isKnockout: true,
    citationText:
      "Key personnel must include a registered architect (RA) licensed in Colorado.",
    confidence: 0.88,
  },
  {
    category: "past_performance",
    label: "Healthcare project within 10 years",
    detail:
      "Past performance must include at least one comparable healthcare project completed within 10 years.",
    isKnockout: true,
    citationText:
      "Past performance must include at least one comparable healthcare project completed within 10 years.",
    confidence: 0.88,
  },
  {
    category: "evaluation",
    label: "SF 330 / Brooks Act evaluation factors",
    detail:
      "Evaluation factors for this qualifications-based selection (Brooks Act / SF 330) include professional qualifications, specialized medical facility experience, capacity, and past performance.",
    isKnockout: false,
    citationText:
      "Evaluation factors for this qualifications-based selection (Brooks Act / SF 330)",
    confidence: 0.85,
  },
  {
    category: "submission",
    label: "SF 330 Part I/II with Section H page limit",
    detail:
      "Offerors shall submit SF 330 Part I and Part II. Page limit for Section H is 10 pages.",
    isKnockout: true,
    citationText:
      "Offerors shall submit SF 330 Part I and Part II. Page limit for Section H is 10 pages.",
    confidence: 0.9,
  },
] as const;
