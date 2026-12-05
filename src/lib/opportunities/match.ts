import type { SearchProfileFilters } from "./types";

export type MatchableOpportunity = {
  title: string;
  agency: string | null;
  location: string | null;
  summary: string | null;
  naics: string[];
  psc: string[];
  setAside: string | null;
  estimatedValue: number | null;
  noticeType?: string | null;
};

function parseList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export function profileToFilters(profile: {
  keywords: string | null;
  disciplines: string | null;
  states: string | null;
  naics: string | null;
  psc: string | null;
  setAside: string | null;
  valueMin: number | null;
  valueMax: number | null;
}): SearchProfileFilters {
  return {
    keywords: profile.keywords || undefined,
    disciplines: parseList(profile.disciplines),
    states: parseList(profile.states),
    naics: parseList(profile.naics),
    psc: parseList(profile.psc),
    setAside: profile.setAside || undefined,
    valueMin: profile.valueMin ?? undefined,
    valueMax: profile.valueMax ?? undefined,
  };
}

/**
 * Keyword + structured match score (0–100).
 * Semantic embedding match hooks in when AI/vector layer is configured (Phase 3).
 */
export function scoreOpportunityMatch(
  opp: MatchableOpportunity,
  filters: SearchProfileFilters,
): { score: number; hits: string[]; mode: "keyword" | "semantic_pending" } {
  const hits: string[] = [];
  let score = 0;
  const haystack = [
    opp.title,
    opp.agency,
    opp.location,
    opp.summary,
    opp.noticeType,
    ...opp.naics,
    ...opp.psc,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const keywords = (filters.keywords || "")
    .toLowerCase()
    .split(/[\s,]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 1);

  if (keywords.length) {
    let kwHits = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) {
        kwHits += 1;
        hits.push(`keyword:${kw}`);
      }
    }
    score += Math.min(40, (kwHits / keywords.length) * 40);
  } else {
    score += 10; // neutral when no keywords
  }

  for (const d of filters.disciplines || []) {
    if (haystack.includes(d.toLowerCase())) {
      score += 8;
      hits.push(`discipline:${d}`);
    }
  }

  for (const st of filters.states || []) {
    const needle = st.toLowerCase();
    if ((opp.location || "").toLowerCase().includes(needle)) {
      score += 12;
      hits.push(`state:${st}`);
    }
  }

  for (const n of filters.naics || []) {
    if (opp.naics.includes(n)) {
      score += 15;
      hits.push(`naics:${n}`);
    }
  }

  for (const p of filters.psc || []) {
    if (opp.psc.includes(p)) {
      score += 10;
      hits.push(`psc:${p}`);
    }
  }

  if (filters.setAside) {
    if (
      (opp.setAside || "")
        .toLowerCase()
        .includes(filters.setAside.toLowerCase())
    ) {
      score += 10;
      hits.push(`set_aside:${filters.setAside}`);
    }
  }

  if (filters.valueMin != null || filters.valueMax != null) {
    if (opp.estimatedValue != null) {
      const okMin =
        filters.valueMin == null || opp.estimatedValue >= filters.valueMin;
      const okMax =
        filters.valueMax == null || opp.estimatedValue <= filters.valueMax;
      if (okMin && okMax) {
        score += 8;
        hits.push("value_band");
      }
    }
  }

  // Hook: semantic vector similarity will add up to +30 when embeddings available
  const semanticPending = Boolean(process.env.OPENAI_API_KEY?.trim());

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    hits,
    mode: semanticPending ? "semantic_pending" : "keyword",
  };
}

export function opportunityMatchesFilters(
  opp: MatchableOpportunity,
  filters: SearchProfileFilters,
  minScore = 25,
): boolean {
  if (
    !filters.keywords &&
    !(filters.disciplines?.length) &&
    !(filters.states?.length) &&
    !(filters.naics?.length) &&
    !(filters.psc?.length) &&
    !filters.setAside &&
    filters.valueMin == null &&
    filters.valueMax == null
  ) {
    return true;
  }
  return scoreOpportunityMatch(opp, filters).score >= minScore;
}
