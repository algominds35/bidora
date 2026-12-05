/**
 * Deterministic solicitation requirement extraction (offline-capable).
 * AI provider path is optional — never invents requirements without text spans.
 */

export type ExtractedRequirement = {
  category: string;
  label: string;
  detail: string;
  isKnockout: boolean;
  citationText: string;
  confidence: number;
};

const KO_RE = /\b(shall|must|mandatory|required to|knock.?out|minimum requirement)\b/i;
const EVAL_RE =
  /\b(evaluation factor|selection criteria?|scoring|sf[\s-]?330|qualifications.?based|brooks act)\b/i;
const PERSONNEL_RE =
  /\b(key personnel|project manager|principal|registered architect|\bPE\b|\bRA\b|resume)\b/i;
const PAST_PERF_RE =
  /\b(past performance|comparable project|similar project|within \d+ years|reference project)\b/i;
const SUBMIT_RE =
  /\b(submit|due date|response deadline|page limit|volume\s*[ivx0-9]+|sf[\s-]?330)\b/i;
const SET_ASIDE_RE =
  /\b(set[- ]aside|small business|sdvosb|wosb|hubzone|8\(a\)|dbE|WBE)\b/i;

function pushUnique(
  out: ExtractedRequirement[],
  item: ExtractedRequirement,
  max = 24,
) {
  if (out.length >= max) return;
  const key = item.detail.toLowerCase().slice(0, 120);
  if (out.some((r) => r.detail.toLowerCase().slice(0, 120) === key)) return;
  out.push(item);
}

/**
 * Heuristic extraction labeled for offline / no-AI runs.
 * Confidence stays ≤ 0.55 so UI never presents these as model-grade.
 */
export function extractRequirementsHeuristic(text: string): ExtractedRequirement[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length >= 24 && l.length < 420);

  const out: ExtractedRequirement[] = [];

  for (const line of lines) {
    if (EVAL_RE.test(line)) {
      pushUnique(out, {
        category: "evaluation",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: false,
        citationText: line.slice(0, 240),
        confidence: 0.45,
      });
    }
    if (PERSONNEL_RE.test(line)) {
      pushUnique(out, {
        category: "personnel",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: KO_RE.test(line),
        citationText: line.slice(0, 240),
        confidence: 0.42,
      });
    }
    if (PAST_PERF_RE.test(line)) {
      pushUnique(out, {
        category: "past_performance",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: KO_RE.test(line),
        citationText: line.slice(0, 240),
        confidence: 0.44,
      });
    }
    if (SUBMIT_RE.test(line) && /shall|must|required|due|page/i.test(line)) {
      pushUnique(out, {
        category: "submission",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: /shall|must|mandatory/i.test(line),
        citationText: line.slice(0, 240),
        confidence: 0.4,
      });
    }
    if (SET_ASIDE_RE.test(line)) {
      pushUnique(out, {
        category: "set_aside",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: false,
        citationText: line.slice(0, 240),
        confidence: 0.38,
      });
    }
    if (
      KO_RE.test(line) &&
      !EVAL_RE.test(line) &&
      !PERSONNEL_RE.test(line) &&
      !PAST_PERF_RE.test(line)
    ) {
      pushUnique(out, {
        category: "eligibility",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: true,
        citationText: line.slice(0, 240),
        confidence: 0.4,
      });
    }
  }

  return out;
}

export type ExtractionMode = "heuristic" | "ai_pending" | "ai";

/** Honest mode label for jobs / UI. */
export function resolveExtractionMode(aiKeysPresent: boolean): ExtractionMode {
  return aiKeysPresent ? "ai_pending" : "heuristic";
}
