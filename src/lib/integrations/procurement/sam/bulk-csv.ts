/**
 * SAM.gov public Contract Opportunities bulk CSV (Data Services).
 * No API key. Regenerated daily. Prefer this over Opportunities API for Sync
 * so clients are not blocked by role-based daily request limits (HTTP 429).
 *
 * Prefer the public S3 object (stable 200). The sam.gov download URL 303-redirects
 * to a short-lived signed URL and is flakier on serverless.
 */
import type { NormalizedOpportunity } from "../types";

/** Direct public object — preferred on Vercel. */
export const SAM_BULK_CSV_S3_URL =
  "https://s3.amazonaws.com/falextracts/Contract%20Opportunities/datagov/ContractOpportunitiesFullCSV.csv";

/** Official Data Services entry (303 → signed S3). */
export const SAM_BULK_CSV_URL =
  "https://sam.gov/api/prod/fileextractservices/v1/api/download/Contract%20Opportunities/datagov/ContractOpportunitiesFullCSV.csv?privacy=Public";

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

export type BulkSyncOptions = {
  keywords?: string;
  limit?: number;
  /** Max CSV data rows to scan before giving up (newest-first file). */
  maxScan?: number;
  /** Abort / overall budget for the download+parse. */
  timeoutMs?: number;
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

function matchesFilters(
  row: Record<string, string>,
  keywords: string | undefined,
): boolean {
  const naics = (row.NaicsCode || "").replace(/\D/g, "").slice(0, 6);
  const title = row.Title || "";
  const desc = row.Description || "";
  const hay = `${title} ${desc}`;

  if (keywords && keywords.trim()) {
    const parts = keywords
      .toLowerCase()
      .split(/[\s,/]+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 2);
    if (parts.some((p) => hay.toLowerCase().includes(p))) return true;
  }

  if (naics && DEFAULT_AE_NAICS.has(naics)) return true;
  if (naics.startsWith("5413")) return true;
  if (AE_TITLE_RE.test(title)) return true;
  return false;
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

async function openBulkCsvStream(timeoutMs: number): Promise<ReadableStream<Uint8Array>> {
  const headers = {
    Accept: "text/csv,*/*",
    // Newest rows are at the start — only pull the head of the ~250MB file.
    Range: "bytes=0-3500000",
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
      lastErr = new Error(`SAM bulk CSV HTTP ${res.status} from ${url.includes("s3.amazonaws.com") ? "S3" : "sam.gov"}`);
    } catch (err) {
      lastErr =
        err instanceof Error
          ? err
          : new Error("SAM bulk CSV fetch failed");
    }
  }
  throw lastErr || new Error("SAM bulk CSV download failed");
}

/**
 * Stream the public daily CSV and return matching live (non-synthetic) notices.
 * Stops early once `limit` matches are found or `maxScan` rows are read.
 */
export async function searchSamBulkCsv(
  opts: BulkSyncOptions = {},
): Promise<{
  items: NormalizedOpportunity[];
  scanned: number;
  source: "bulk_csv";
}> {
  const limit = Math.min(opts.limit ?? 25, 50);
  const maxScan = opts.maxScan ?? 2500;
  const timeoutMs = opts.timeoutMs ?? 25_000;
  const keywords = opts.keywords?.trim() || undefined;

  const body = await openBulkCsvStream(timeoutMs);
  const reader = body.getReader();
  let buffer = "";
  let headers: string[] | null = null;
  let scanned = 0;
  const items: NormalizedOpportunity[] = [];
  const decoder = new TextDecoder("utf-8");

  const consumeLine = (rawLine: string) => {
    const line = rawLine.replace(/\r$/, "");
    if (!line) return;
    if (!headers) {
      headers = splitCsvLine(line).map((h) => h.replace(/^"|"$/g, ""));
      return;
    }
    scanned += 1;
    if (scanned > maxScan || items.length >= limit) return;
    const cols = splitCsvLine(line);
    // Incomplete last line from Range cut — skip short rows
    if (headers && cols.length < Math.min(10, headers.length)) return;
    const row = rowToObject(headers, cols);
    if ((row.Active || "").toLowerCase() === "no") return;
    if (!matchesFilters(row, keywords)) return;
    const mapped = mapBulkCsvRow(row);
    if (mapped) items.push(mapped);
  };

  while (items.length < limit && scanned < maxScan) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      consumeLine(line);
      if (items.length >= limit || scanned >= maxScan) break;
    }
    if (items.length >= limit || scanned >= maxScan) break;
  }

  try {
    await reader.cancel();
  } catch {
    /* ignore */
  }

  const seen = new Set<string>();
  const deduped: NormalizedOpportunity[] = [];
  for (const item of items) {
    if (seen.has(item.externalId)) continue;
    seen.add(item.externalId);
    deduped.push(item);
  }

  return { items: deduped, scanned, source: "bulk_csv" };
}

export const __test = { matchesFilters };
