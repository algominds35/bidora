/**
 * SAM.gov public Contract Opportunities bulk CSV (Data Services).
 * No API key. Regenerated daily. Prefer this over Opportunities API for Sync
 * so clients are not blocked by role-based daily request limits (HTTP 429).
 *
 * Prefer the public S3 object (stable 200). The sam.gov download URL 303-redirects
 * to a short-lived signed URL and is flakier on serverless.
 *
 * Nationwide A/E ingest streams the full ~247MB extract via byte-range chunks
 * and keeps only active architecture/engineering-relevant notices (NAICS / title).
 */
import type { NormalizedOpportunity } from "../types";

/** Direct public object — preferred on Vercel. */
export const SAM_BULK_CSV_S3_URL =
  "https://s3.amazonaws.com/falextracts/Contract%20Opportunities/datagov/ContractOpportunitiesFullCSV.csv";

/** Official Data Services entry (303 → signed S3). */
export const SAM_BULK_CSV_URL =
  "https://sam.gov/api/prod/fileextractservices/v1/api/download/Contract%20Opportunities/datagov/ContractOpportunitiesFullCSV.csv?privacy=Public";

/** Soft ceiling so a single Sync cannot unbounded-allocate memory. */
export const BULK_IMPORT_SOFT_CAP = 3000;

const DEFAULT_AE_NAICS = new Set([
  "541310",
  "541320",
  "541330",
  "541340",
  "541350",
  "541360",
  "541370",
  "541380",
  "236220",
]);

const AE_TITLE_RE =
  /\b(architect|architecture|engineering|engineer|a\/e|design services|landscape|structural|civil|mep)\b/i;

/** ~40MB chunks keep serverless memory/time under control across the full file. */
const CHUNK_BYTES = 40_000_000;

export type BulkSyncOptions = {
  keywords?: string;
  /**
   * Max matching notices to return. Defaults to BULK_IMPORT_SOFT_CAP.
   * Hard-capped at BULK_IMPORT_SOFT_CAP (no fabricated fill).
   */
  limit?: number;
  /** Max CSV data rows to scan before giving up (newest-first file). */
  maxScan?: number;
  /** Abort / overall budget for the download+parse. */
  timeoutMs?: number;
  /**
   * ae_strict (default for nationwide): A/E NAICS set (5413xx, 236220) or title regex.
   * keywords: still requires A/E relevance; optional keywords narrow further.
   */
  filterMode?: "ae_strict" | "keywords";
  /**
   * When true (default), walk the full CSV via Range chunks until limit/maxScan.
   * When false, only the first chunk (~40MB) — faster preview Sync.
   */
  fullFile?: boolean;
};

/** Minimal RFC4180-ish CSV split for SAM quoted fields. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function rowToObject(headers: string[], cols: string[]): Record<string, string> {
  const o: Record<string, string> = {};
  for (let i = 0; i < headers.length; i++) {
    o[headers[i]!] = (cols[i] ?? "").trim();
  }
  return o;
}

function isAeRelevant(row: Record<string, string>): boolean {
  const naics = (row.NaicsCode || "").replace(/\D/g, "").slice(0, 6);
  const title = row.Title || "";
  if (naics && DEFAULT_AE_NAICS.has(naics)) return true;
  if (naics.startsWith("5413")) return true;
  if (AE_TITLE_RE.test(title)) return true;
  return false;
}

function matchesFilters(
  row: Record<string, string>,
  keywords: string | undefined,
  filterMode: "ae_strict" | "keywords",
): boolean {
  const ae = isAeRelevant(row);
  if (filterMode === "ae_strict") return ae;

  // keywords mode: still require A/E relevance; keywords only narrow further.
  if (!ae) return false;
  if (!keywords || !keywords.trim()) return true;

  const title = row.Title || "";
  const desc = row.Description || "";
  const hay = `${title} ${desc}`.toLowerCase();
  const parts = keywords
    .toLowerCase()
    .split(/[\s,/]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 2 && p !== "a/e");
  if (parts.length === 0) return true;
  return parts.some((p) => hay.includes(p));
}

export function mapBulkCsvRow(row: Record<string, string>): NormalizedOpportunity | null {
  const noticeId = row.NoticeId || "";
  const title = row.Title || "";
  if (!noticeId || !title) return null;

  const city = row.PopCity || row.City || "";
  const state = row.PopState || row.State || "";
  const location = [city, state].filter(Boolean).join(", ") || null;
  const naicsRaw = (row.NaicsCode || "").trim();
  const naics = naicsRaw
    ? naicsRaw
        .split(/[;,\s]+/)
        .map((s) => s.replace(/\D/g, "").slice(0, 6))
        .filter(Boolean)
    : [];
  const psc = (row.ClassificationCode || "").trim()
    ? [(row.ClassificationCode || "").trim()]
    : [];

  return {
    sourceId: "sam_gov",
    externalId: noticeId,
    title,
    agency: row["Department/Ind.Agency"] || row["Sub-Tier"] || row.Office || null,
    location,
    postedAt: row.PostedDate || null,
    dueAt: row.ResponseDeadLine || row.ArchiveDate || null,
    naics,
    psc,
    setAside: row.SetASide || row.SetASideCode || null,
    estimatedValue: null,
    summary: (row.Description || "").slice(0, 2000) || null,
    noticeType: row.Type || row.BaseType || null,
    solicitationNumber: row["Sol#"] || null,
    sourceUrl: row.Link || null,
    isSynthetic: false,
    amendmentOfExternalId: null,
    rawMetadata: {
      extract: "ContractOpportunitiesFullCSV",
      active: row.Active,
    },
  };
}

async function resolveCsvUrl(): Promise<string> {
  // Prefer S3; fall back to sam.gov entry which 303s to a signed URL.
  return SAM_BULK_CSV_S3_URL;
}

async function headContentLength(timeoutMs: number): Promise<number | null> {
  try {
    const res = await fetch(SAM_BULK_CSV_S3_URL, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(Math.min(timeoutMs, 15_000)),
    });
    const len = res.headers.get("content-length");
    if (len && /^\d+$/.test(len)) return Number(len);
  } catch {
    /* ignore — caller will use a default span */
  }
  return null;
}

async function openBulkCsvRange(
  start: number,
  end: number,
  timeoutMs: number,
): Promise<ReadableStream<Uint8Array>> {
  const headers = {
    Accept: "text/csv,*/*",
    Range: `bytes=${start}-${end}`,
  } as Record<string, string>;

  const tryUrls = [SAM_BULK_CSV_S3_URL, SAM_BULK_CSV_URL];
  let lastErr: Error | null = null;
  for (const url of tryUrls) {
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
        headers,
      });
      if ((res.ok || res.status === 206) && res.body) {
        return res.body;
      }
      lastErr = new Error(
        `SAM bulk CSV HTTP ${res.status} from ${url.includes("s3.amazonaws.com") ? "S3" : "sam.gov"}`,
      );
    } catch (err) {
      lastErr =
        err instanceof Error ? err : new Error("SAM bulk CSV fetch failed");
    }
  }
  throw lastErr || new Error("SAM bulk CSV download failed");
}

type ParseState = {
  headers: string[] | null;
  scanned: number;
  matchedTotal: number;
  items: NormalizedOpportunity[];
  seen: Set<string>;
};

async function parseRangeIntoState(
  start: number,
  end: number,
  timeoutMs: number,
  state: ParseState,
  opts: {
    limit: number;
    maxScan: number;
    keywords?: string;
    filterMode: "ae_strict" | "keywords";
    dropPartialFirstLine: boolean;
  },
): Promise<void> {
  const body = await openBulkCsvRange(start, end, timeoutMs);
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let droppedPartial = !opts.dropPartialFirstLine;

  const consumeLine = (rawLine: string) => {
    const line = rawLine.replace(/\r$/, "");
    if (!line) return;
    if (!state.headers) {
      state.headers = splitCsvLine(line).map((h) => h.replace(/^"|"$/g, ""));
      return;
    }
    if (state.scanned >= opts.maxScan || state.items.length >= opts.limit) return;
    state.scanned += 1;
    const cols = splitCsvLine(line);
    if (state.headers && cols.length < Math.min(10, state.headers.length)) return;
    const row = rowToObject(state.headers, cols);
    if ((row.Active || "").toLowerCase() === "no") return;
    if (!matchesFilters(row, opts.keywords, opts.filterMode)) return;
    state.matchedTotal += 1;
    const mapped = mapBulkCsvRow(row);
    if (!mapped) return;
    if (state.seen.has(mapped.externalId)) return;
    state.seen.add(mapped.externalId);
    if (state.items.length < opts.limit) state.items.push(mapped);
  };

  try {
    while (
      state.items.length < opts.limit &&
      state.scanned < opts.maxScan
    ) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (!droppedPartial) {
        const n = buffer.indexOf("\n");
        if (n < 0) continue;
        buffer = buffer.slice(n + 1);
        droppedPartial = true;
      }
      let idx: number;
      while ((idx = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        consumeLine(line);
        if (
          state.items.length >= opts.limit ||
          state.scanned >= opts.maxScan
        ) {
          break;
        }
      }
      if (state.items.length >= opts.limit || state.scanned >= opts.maxScan) {
        break;
      }
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      /* ignore */
    }
  }
}

/**
 * Stream the public daily CSV and return matching live (non-synthetic) notices.
 * Nationwide mode walks the full extract via Range chunks until `limit` or `maxScan`.
 */
export async function searchSamBulkCsv(
  opts: BulkSyncOptions = {},
): Promise<{
  items: NormalizedOpportunity[];
  scanned: number;
  /** A/E-relevant active rows seen (before limit trim / including dupes skipped). */
  matchedTotal: number;
  source: "bulk_csv";
  bytesCovered: number;
  fileBytes: number | null;
}> {
  const limit = Math.min(
    Math.max(1, opts.limit ?? BULK_IMPORT_SOFT_CAP),
    BULK_IMPORT_SOFT_CAP,
  );
  const maxScan = opts.maxScan ?? 120_000;
  const timeoutMs = opts.timeoutMs ?? 90_000;
  const keywords = opts.keywords?.trim() || undefined;
  const filterMode = opts.filterMode ?? "ae_strict";
  const fullFile = opts.fullFile !== false;

  await resolveCsvUrl();
  const fileBytes = await headContentLength(timeoutMs);
  const spanEnd = fullFile
    ? (fileBytes ?? 250_000_000) - 1
    : Math.min(CHUNK_BYTES, (fileBytes ?? CHUNK_BYTES + 1) - 1);

  const state: ParseState = {
    headers: null,
    scanned: 0,
    matchedTotal: 0,
    items: [],
    seen: new Set(),
  };

  let start = 0;
  let bytesCovered = 0;
  while (
    start <= spanEnd &&
    state.items.length < limit &&
    state.scanned < maxScan
  ) {
    const end = Math.min(start + CHUNK_BYTES - 1, spanEnd);
    const chunkTimeout = Math.max(
      20_000,
      Math.floor(timeoutMs / (fullFile ? 4 : 1)),
    );
    await parseRangeIntoState(start, end, chunkTimeout, state, {
      limit,
      maxScan,
      keywords,
      filterMode,
      dropPartialFirstLine: start > 0,
    });
    bytesCovered = end + 1;
    start = end + 1;
  }

  return {
    items: state.items,
    scanned: state.scanned,
    matchedTotal: state.matchedTotal,
    source: "bulk_csv",
    bytesCovered,
    fileBytes,
  };
}

export const __test = { matchesFilters, isAeRelevant, BULK_IMPORT_SOFT_CAP };
