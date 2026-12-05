import type {
  NormalizedOpportunity,
  ProcurementSourceAdapter,
  SearchQuery,
  SearchResultPage,
} from "../types";

const SAM_BASE =
  process.env.SAM_GOV_API_BASE?.trim() ||
  "https://api.sam.gov/opportunities/v2/search";

const DEFAULT_LIMIT = 25;
/**
 * Keep retries short — Vercel server actions + the Sync button hang if we
 * sleep for minutes on SAM 429s. Prefer a fast honest error over a stuck UI.
 */
const MAX_RETRIES = 2;
const FETCH_TIMEOUT_MS = 20_000;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function retryAfterMs(res: Response, attempt: number): number {
  const header = res.headers?.get?.("retry-after");
  if (header) {
    const asInt = Number(header);
    if (Number.isFinite(asInt) && asInt > 0) {
      // Cap hard so Sync never waits more than a few seconds per attempt
      return Math.min(asInt * 1000, 3000);
    }
  }
  // 429: one short pause only — then fail with a clear message
  if (res.status === 429) {
    return Math.min(1500 * (attempt + 1), 3000);
  }
  return Math.min(1000 * 2 ** attempt, 4000);
}

export function samGovApiKey(): string | null {
  const key = process.env.SAM_GOV_API_KEY?.trim();
  return key || null;
}

/** Exported for unit tests — maps a SAM Opportunities API row. */
export function mapSamNotice(raw: Record<string, unknown>): NormalizedOpportunity {
  const naicsCodes: string[] = [];
  const naics = raw.naicsCode ?? raw.naics;
  if (typeof naics === "string") naicsCodes.push(naics);
  if (Array.isArray(naics)) {
    for (const n of naics) {
      if (typeof n === "string") naicsCodes.push(n);
      else if (n && typeof n === "object" && "code" in n) {
        naicsCodes.push(String((n as { code: unknown }).code));
      }
    }
  }

  const pscCodes: string[] = [];
  const psc = raw.classificationCode ?? raw.psc;
  if (typeof psc === "string") pscCodes.push(psc);

  const noticeId = String(
    raw.noticeId ?? raw.opportunityId ?? raw.solicitationNumber ?? "",
  );
  const title = String(raw.title ?? "Untitled opportunity");
  const agency =
    (raw.fullParentPathName as string) ||
    (raw.organizationName as string) ||
    (raw.department as string) ||
    null;

  const place =
    (raw.placeOfPerformance as { city?: { name?: string }; state?: { code?: string } }) ||
    null;
  const location = place
    ? [place.city?.name, place.state?.code].filter(Boolean).join(", ") || null
    : (raw.placeOfPerformanceCity as string) || null;

  const type = String(raw.type ?? raw.noticeType ?? "");
  const isAmendment = /amend/i.test(type) || Boolean(raw.previousNoticeId);

  return {
    sourceId: "sam_gov",
    externalId: noticeId || `sam-${Buffer.from(title).toString("base64url").slice(0, 24)}`,
    title,
    agency,
    location,
    postedAt: (raw.postedDate as string) || (raw.publishDate as string) || null,
    dueAt:
      (raw.responseDeadLine as string) ||
      (raw.archiveDate as string) ||
      null,
    naics: naicsCodes,
    psc: pscCodes,
    setAside: (raw.typeOfSetAsideDescription as string) || (raw.typeOfSetAside as string) || null,
    estimatedValue: null,
    summary: (raw.description as string) || null,
    noticeType: type || null,
    solicitationNumber: (raw.solicitationNumber as string) || null,
    sourceUrl: (raw.uiLink as string) || null,
    isSynthetic: false,
    amendmentOfExternalId: isAmendment
      ? String(raw.previousNoticeId ?? raw.relatedNoticeId ?? "") || null
      : null,
    rawMetadata: raw,
  };
}

/** Collapse duplicate externalIds within a page (keep first). */
export function dedupeByExternalId(
  items: NormalizedOpportunity[],
): NormalizedOpportunity[] {
  const seen = new Set<string>();
  const out: NormalizedOpportunity[] = [];
  for (const item of items) {
    if (!item.externalId || seen.has(item.externalId)) continue;
    seen.add(item.externalId);
    out.push(item);
  }
  return out;
}

/** Exported for unit tests — retries on 429/5xx with exponential backoff. */
export async function fetchSamPage(
  apiKey: string,
  query: SearchQuery,
  attempt = 0,
): Promise<{
  items: NormalizedOpportunity[];
  total: number | null;
  retries: number;
  rateLimited: boolean;
}> {
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, 100);
  const offset = query.offset ?? 0;

  const params = new URLSearchParams();
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  params.set("api_key", apiKey);
  if (query.keywords) params.set("q", query.keywords);
  if (query.postedFrom) params.set("postedFrom", query.postedFrom);
  if (query.postedTo) params.set("postedTo", query.postedTo);
  if (query.naics?.length) params.set("ncode", query.naics.join(","));
  if (query.psc?.length) params.set("ccode", query.psc.join(","));
  if (query.setAside) params.set("typeOfSetAside", query.setAside);
  // Default to active solicitations when no dates provided
  if (!query.postedFrom && !query.postedTo) {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    params.set(
      "postedFrom",
      `${String(from.getMonth() + 1).padStart(2, "0")}/${String(from.getDate()).padStart(2, "0")}/${from.getFullYear()}`,
    );
    params.set(
      "postedTo",
      `${String(to.getMonth() + 1).padStart(2, "0")}/${String(to.getDate()).padStart(2, "0")}/${to.getFullYear()}`,
    );
  }

  let res: Response;
  try {
    res = await fetch(`${SAM_BASE}?${params.toString()}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-Api-Key": apiKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/abort|timeout/i.test(msg)) {
      throw new Error(
        "SAM.gov timed out. Wait a minute, then click Sync once — do not leave Syncing… running.",
      );
    }
    throw err;
  }

  if (res.status === 429 || res.status >= 500) {
    // Fail fast on 429 after at most one short retry — long sleeps freeze the Sync button.
    if (res.status === 429 && attempt >= 1) {
      throw new Error(
        "SAM.gov rate limit (HTTP 429). Refresh the page, wait 2–3 minutes, then click Sync once.",
      );
    }
    if (attempt < MAX_RETRIES) {
      await sleep(retryAfterMs(res, attempt));
      const next = await fetchSamPage(apiKey, query, attempt + 1);
      return {
        ...next,
        retries: next.retries + 1,
        rateLimited: res.status === 429 || next.rateLimited,
      };
    }
    if (res.status === 429) {
      throw new Error(
        "SAM.gov rate limit (HTTP 429). Refresh the page, wait 2–3 minutes, then click Sync once.",
      );
    }
    throw new Error(
      `SAM.gov request failed after retries (HTTP ${res.status})`,
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`SAM.gov error HTTP ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    opportunitiesData?: Record<string, unknown>[];
    totalRecords?: number;
  };

  const rows = data.opportunitiesData ?? [];
  const items = dedupeByExternalId(
    rows.map(mapSamNotice).filter((i) => i.externalId),
  );

  return {
    items,
    total: typeof data.totalRecords === "number" ? data.totalRecords : null,
    retries: attempt,
    rateLimited: false,
  };
}

export const samGovAdapter: ProcurementSourceAdapter = {
  id: "sam_gov",
  name: "SAM.gov",
  configured: () => Boolean(samGovApiKey()),
  async search(query: SearchQuery): Promise<SearchResultPage> {
    const key = samGovApiKey();
    if (!key) {
      return {
        items: [],
        total: 0,
        nextOffset: null,
        sourceId: "sam_gov",
        meta: {
          configured: false,
          synthetic: false,
          message:
            "SAM_GOV_API_KEY is not configured. Live SAM.gov notices are not available. Use Discover filters against demo/manual rows or add a key in .env.local.",
        },
      };
    }

    try {
      const limit = query.limit ?? DEFAULT_LIMIT;
      const offset = query.offset ?? 0;
      const page = await fetchSamPage(key, query);
      const nextOffset =
        page.total != null && offset + page.items.length < page.total
          ? offset + page.items.length
          : page.items.length === limit
            ? offset + page.items.length
            : null;

      return {
        items: page.items,
        total: page.total,
        nextOffset,
        sourceId: "sam_gov",
        meta: {
          configured: true,
          synthetic: false,
          retries: page.retries,
          rateLimited: page.rateLimited,
        },
      };
    } catch (err) {
      return {
        items: [],
        total: 0,
        nextOffset: null,
        sourceId: "sam_gov",
        meta: {
          configured: true,
          synthetic: false,
          message: err instanceof Error ? err.message : "SAM.gov request failed",
        },
      };
    }
  },
};
