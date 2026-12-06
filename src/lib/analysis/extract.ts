/**
 * Solicitation requirement extraction.
 * Heuristic path is offline-capable. OpenAI path never invents requirements
 * without a verifiable citation span in the source text.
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
  /\b(submit|due date|response deadline|page limit|volume\s*[ivx0-9]+|sf[\s-]?330|proposal due)\b/i;
const SET_ASIDE_RE =
  /\b(set[- ]aside|small business|sdvosb|wosb|hubzone|8\(a\)|dbE|WBE)\b/i;
const SCOPE_RE =
  /\b(a\/e|architect|engineering|design services|proposed design|structural|hvac|modernization|renovation|capacity|facilities management|professional services)\b/i;
const REGISTRATION_RE =
  /\b(sam\.gov|unique entity|uei|cage code|active registration)\b/i;
const DEADLINE_RE =
  /\b(closing date|response date|offers due|proposals? due|submission deadline|due by|nlt\b|no later than)\b/i;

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

/** Normalize for citation matching (whitespace / quotes / dashes). */
export function normalizeCitationHaystack(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Heuristic extraction labeled for offline / no-AI runs.
 * Confidence stays ≤ 0.55 so UI never presents these as model-grade.
 */
export function extractRequirementsHeuristic(text: string): ExtractedRequirement[] {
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
    if (DEADLINE_RE.test(line)) {
      pushUnique(out, {
        category: "deadline",
        label: line.slice(0, 90),
        detail: line,
        isKnockout: true,
        citationText: line.slice(0, 240),
        confidence: 0.48,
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
        isKnockout: false,
        citationText: line.slice(0, 240),
        confidence: 0.36,
      });
    }
  }

  return out;
}

export type ExtractionMode = "heuristic" | "ai_pending" | "ai";

/** Honest mode label for jobs / UI — OpenAI only, not Anthropic-only. */
export function resolveExtractionMode(openaiKeyPresent: boolean): ExtractionMode {
  return openaiKeyPresent ? "ai" : "heuristic";
}

function citationExistsInSource(citation: string, source: string): boolean {
  const hay = normalizeCitationHaystack(source);
  const needle = normalizeCitationHaystack(citation).slice(0, 64);
  if (needle.length < 12) return false;
  if (hay.includes(needle)) return true;
  // Retry with a shorter core span if punctuation trimmed the match.
  const short = needle.slice(0, 36);
  return short.length >= 16 && hay.includes(short);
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
  droppedForCitation?: number;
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
              "Extract US federal A/E (architecture & engineering) procurement requirements from solicitation or notice text. Return JSON {\"requirements\":[{\"category\",\"label\",\"detail\",\"isKnockout\",\"citationText\",\"confidence\"}]}. " +
              "Cover: eligibility, evaluation criteria, key personnel, past performance, submission instructions, deadlines, set-asides, and SF 330 / Brooks Act items when present. " +
              "citationText MUST be a verbatim contiguous substring copied from the source (prefer 20–180 characters). Never invent licenses, scores, dates, or qualifications not in the text. " +
              "Categories: eligibility|evaluation|personnel|past_performance|submission|deadline|set_aside|scope|other. Prefer 6–16 high-signal items over filler.",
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
    let droppedForCitation = 0;
    for (const item of parsed.requirements || []) {
      if (!item || typeof item !== "object") continue;
      const r = item as Record<string, unknown>;
      const citationText = String(r.citationText || "").trim();
      const detail = String(r.detail || "").trim();
      if (!citationText || !detail) continue;
      if (!citationExistsInSource(citationText, text)) {
        droppedForCitation += 1;
        continue;
      }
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
      droppedForCitation,
      error:
        out.length === 0
          ? droppedForCitation > 0
            ? `OpenAI returned items but ${droppedForCitation} lacked verifiable citations`
            : "OpenAI returned zero requirements"
          : undefined,
    };
  } catch (err) {
    return {
      requirements: [],
      model: null,
      error: err instanceof Error ? err.message : "OpenAI extract failed",
    };
  }
}
