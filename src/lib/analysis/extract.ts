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
const SCOPE_RE =
  /\b(a\/e|architect|engineering|design services|proposed design|structural|hvac|modernization|renovation|capacity|facilities management|professional services)\b/i;
const REGISTRATION_RE =
  /\b(sam\.gov|unique entity|uei|cage code|active registration)\b/i;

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
  // Split on newlines and sentence boundaries so dense CSV descriptions still yield spans.
  const lines = text
    .replace(/\r\n/g, "\n")
    .split(/\n|(?<=[.!?])\s+(?=[A-Z("])/)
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
    if (REGISTRATION_RE.test(line)) {
      pushUnique(out, {
        category: "eligibility",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: KO_RE.test(line),
        citationText: line.slice(0, 240),
        confidence: 0.4,
      });
    }
    if (SCOPE_RE.test(line)) {
      pushUnique(out, {
        category: "scope",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: KO_RE.test(line),
        citationText: line.slice(0, 240),
        confidence: 0.36,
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
  return aiKeysPresent ? "ai" : "heuristic";
}

function citationExistsInSource(citation: string, source: string): boolean {
  const needle = citation.trim().slice(0, 48).toLowerCase();
  if (needle.length < 12) return false;
  return source.toLowerCase().includes(needle);
}

/**
 * Live OpenAI extraction. Every returned requirement must cite a span that
 * appears in the source text — otherwise we drop it (never invent).
 */
export async function extractRequirementsOpenAI(
  text: string,
): Promise<{
  requirements: ExtractedRequirement[];
  model: string | null;
  error?: string;
}> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    return { requirements: [], model: null, error: "OPENAI_API_KEY missing" };
  }

  const clipped = text.slice(0, 14000);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Extract US A/E procurement requirements from solicitation text. Return JSON {\"requirements\":[{\"category\",\"label\",\"detail\",\"isKnockout\",\"citationText\",\"confidence\"}]}. citationText MUST be a verbatim substring from the source. Never invent licenses, scores, or qualifications. Categories: eligibility|evaluation|personnel|past_performance|submission|set_aside|other.",
          },
          {
            role: "user",
            content: clipped,
          },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        requirements: [],
        model: null,
        error: `OpenAI HTTP ${res.status}: ${body.slice(0, 200)}`,
      };
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };
    const raw = data.choices?.[0]?.message?.content || "{}";
    let parsed: { requirements?: unknown[] } = {};
    try {
      parsed = JSON.parse(raw) as { requirements?: unknown[] };
    } catch {
      return {
        requirements: [],
        model: data.model || "gpt-4o-mini",
        error: "OpenAI returned non-JSON content",
      };
    }
    const out: ExtractedRequirement[] = [];
    for (const item of parsed.requirements || []) {
      if (!item || typeof item !== "object") continue;
      const r = item as Record<string, unknown>;
      const citationText = String(r.citationText || "").trim();
      const detail = String(r.detail || "").trim();
      if (!citationText || !detail) continue;
      if (!citationExistsInSource(citationText, text)) continue;
      pushUnique(out, {
        category: String(r.category || "other").slice(0, 40),
        label: String(r.label || detail).slice(0, 90),
        detail: detail.slice(0, 420),
        isKnockout: Boolean(r.isKnockout),
        citationText: citationText.slice(0, 240),
        confidence: Math.min(
          0.92,
          Math.max(0.55, Number(r.confidence) || 0.7),
        ),
      });
    }
    return {
      requirements: out,
      model: data.model || "gpt-4o-mini",
    };
  } catch (err) {
    return {
      requirements: [],
      model: null,
      error: err instanceof Error ? err.message : "OpenAI extract failed",
    };
  }
}
