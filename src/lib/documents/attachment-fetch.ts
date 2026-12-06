/**
 * Fetch publicly accessible solicitation attachments from allowlisted hosts.
 * Manual upload remains the fallback when retrieval fails or is blocked.
 */
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { documents, opportunities } from "@/lib/db/schema";
import { storeAndQueueDocument } from "@/lib/documents/ingest";

const MAX_BYTES = 12_000_000;
const FETCH_TIMEOUT_MS = 20_000;

const ALLOWED_HOST_SUFFIXES = [
  "sam.gov",
  "gsa.gov",
  "va.gov",
  "army.mil",
  "navy.mil",
  "af.mil",
  "usace.army.mil",
  "dhs.gov",
  "state.gov",
  "nasa.gov",
  "amazonaws.com", // SAM/S3 extracts and some public buckets
];

export function isAllowedAttachmentHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

function looksLikeDocumentUrl(url: string): boolean {
  const lower = url.toLowerCase().split("?")[0] || "";
  return (
    lower.endsWith(".pdf") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".txt")
  );
}

function filenameFromUrl(url: string, fallback: string): string {
  try {
    const base = decodeURIComponent(
      new URL(url).pathname.split("/").filter(Boolean).pop() || fallback,
    );
    return base.slice(0, 180) || fallback;
  } catch {
    return fallback;
  }
}

async function fetchBuffer(
  url: string,
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "BidoraAssistant/1.0 (+procurement analysis; public fetch)",
        Accept: "application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,*/*",
      },
    });
    if (!res.ok) return null;
    const finalHost = new URL(res.url).hostname;
    if (!isAllowedAttachmentHost(finalHost)) return null;
    const contentType = res.headers.get("content-type") || "application/octet-stream";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) return null;
    return { buffer: buf, contentType };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Extract candidate document URLs from a notice HTML page. */
export function extractAttachmentUrlsFromHtml(
  html: string,
  baseUrl: string,
): string[] {
  const out: string[] = [];
  const hrefRe = /href\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRe.exec(html))) {
    const raw = m[1];
    if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) continue;
    try {
      const abs = new URL(raw, baseUrl).toString();
      if (!isAllowedAttachmentHost(new URL(abs).hostname)) continue;
      if (looksLikeDocumentUrl(abs) || /\/download\//i.test(abs) || /attachment/i.test(abs)) {
        out.push(abs);
      }
    } catch {
      /* skip */
    }
  }
  return [...new Set(out)].slice(0, 5);
}

export type AttachmentFetchResult = {
  attempted: boolean;
  downloaded: number;
  skipped: number;
  errors: string[];
  documentIds: string[];
  note: string;
};

/**
 * Try to pull public solicitation files for an opportunity.
 * Never invents attachments — only downloads when a public URL is found.
 */
export async function fetchPublicSolicitationAttachments(opts: {
  orgId: string;
  opportunityId: string;
  createdBy: string;
}): Promise<AttachmentFetchResult> {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opts.opportunityId),
        eq(opportunities.orgId, opts.orgId),
      ),
    )
    .get();

  if (!opp) {
    return {
      attempted: false,
      downloaded: 0,
      skipped: 0,
      errors: ["Opportunity not found"],
      documentIds: [],
      note: "No opportunity",
    };
  }

  const existing = db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.orgId, opts.orgId),
        eq(documents.opportunityId, opts.opportunityId),
      ),
    )
    .all();

  // Already have a non-notice document — don't re-download aggressively.
  if (existing.some((d) => d.kind !== "notice_text" && d.parseStatus !== "failed")) {
    return {
      attempted: false,
      downloaded: 0,
      skipped: existing.length,
      errors: [],
      documentIds: existing.map((d) => d.id),
      note: "Documents already on file — skipped remote fetch",
    };
  }

  const candidates: string[] = [];
  const sourceUrl = opp.sourceUrl?.trim() || "";
  const noticeIds = [opp.externalId, opp.solicitationNumber].filter(
    (v): v is string => Boolean(v && String(v).trim()),
  );

  // Prefer classic /opp/{id}/view pages — workspace SPA shells rarely expose hrefs.
  const pageUrls: string[] = [];
  if (sourceUrl) pageUrls.push(sourceUrl);
  for (const nid of noticeIds) {
    pageUrls.push(`https://sam.gov/opp/${encodeURIComponent(nid)}/view`);
  }

  for (const pageUrl of [...new Set(pageUrls)].slice(0, 3)) {
    try {
      const host = new URL(pageUrl).hostname;
      if (!isAllowedAttachmentHost(host)) continue;
      if (looksLikeDocumentUrl(pageUrl)) {
        candidates.push(pageUrl);
        continue;
      }
      const page = await fetchBuffer(pageUrl);
      if (!page) continue;
      const html = page.buffer.toString("utf8");
      candidates.push(...extractAttachmentUrlsFromHtml(html, pageUrl));
    } catch {
      /* ignore bad page URL */
    }
  }

  // SAM API attachment discovery when key present + solicitation number.
  const samKey = process.env.SAM_GOV_API_KEY?.trim();
  const noticeId = opp.solicitationNumber || opp.externalId;
  if (samKey && noticeId && candidates.length === 0) {
    try {
      const apiUrl = new URL(
        "https://api.sam.gov/opportunities/v2/search",
      );
      apiUrl.searchParams.set("api_key", samKey);
      apiUrl.searchParams.set("postedFrom", "01/01/2020");
      apiUrl.searchParams.set("postedTo", "12/31/2030");
      apiUrl.searchParams.set("limit", "1");
      apiUrl.searchParams.set("noticeid", noticeId);
      const res = await fetch(apiUrl.toString(), {
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const json = (await res.json()) as {
          opportunitiesData?: Array<{
            resourceLinks?: string[];
            uiLink?: string;
          }>;
        };
        const hit = json.opportunitiesData?.[0];
        for (const link of hit?.resourceLinks || []) {
          if (typeof link === "string") candidates.push(link);
        }
      }
    } catch (err) {
      return {
        attempted: true,
        downloaded: 0,
        skipped: 0,
        errors: [
          `SAM API lookup failed: ${err instanceof Error ? err.message : "error"}`,
        ],
        documentIds: [],
        note: "SAM API attachment lookup failed — use manual upload",
      };
    }
  }

  const unique = [...new Set(candidates)].slice(0, 3);
  if (unique.length === 0) {
    return {
      attempted: true,
      downloaded: 0,
      skipped: 0,
      errors: [],
      documentIds: [],
      note:
        "No public attachment URLs found. Upload a solicitation PDF manually, or analysis will use notice text only.",
    };
  }

  const errors: string[] = [];
  const documentIds: string[] = [];
  let downloaded = 0;
  let skipped = 0;

  for (const url of unique) {
    try {
      if (!isAllowedAttachmentHost(new URL(url).hostname)) {
        skipped += 1;
        continue;
      }
      const file = await fetchBuffer(url);
      if (!file) {
        skipped += 1;
        continue;
      }
      const sha = createHash("sha256").update(file.buffer).digest("hex");
      const dup = existing.find((d) => d.sha256 === sha);
      if (dup) {
        skipped += 1;
        documentIds.push(dup.id);
        continue;
      }
      const name = filenameFromUrl(url, `solicitation-${downloaded + 1}.pdf`);
      const stored = await storeAndQueueDocument({
        orgId: opts.orgId,
        opportunityId: opts.opportunityId,
        filename: name,
        contentType: file.contentType,
        buffer: file.buffer,
        createdBy: opts.createdBy,
        kind: "solicitation",
      });
      documentIds.push(stored.documentId);
      downloaded += 1;
    } catch (err) {
      errors.push(err instanceof Error ? err.message.slice(0, 160) : "fetch error");
    }
  }

  return {
    attempted: true,
    downloaded,
    skipped,
    errors,
    documentIds,
    note:
      downloaded > 0
        ? `Downloaded ${downloaded} public attachment(s)`
        : "Public attachment fetch found no downloadable files — manual upload available",
  };
}

/**
 * Persist notice text as a labeled document so extract jobs can cite spans
 * when no PDF is available. Idempotent per opportunity.
 */
export async function ensureNoticeTextDocument(opts: {
  orgId: string;
  opportunityId: string;
  createdBy: string;
}): Promise<string | null> {
  const opp = db
    .select()
    .from(opportunities)
    .where(
      and(
        eq(opportunities.id, opts.opportunityId),
        eq(opportunities.orgId, opts.orgId),
      ),
    )
    .get();
  if (!opp) return null;

  const text = [opp.title, opp.agency, opp.noticeType, opp.setAside, opp.summary]
    .filter(Boolean)
    .join("\n\n")
    .trim();
  if (text.length < 40) return null;

  const existing = db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.orgId, opts.orgId),
        eq(documents.opportunityId, opts.opportunityId),
      ),
    )
    .all()
    .find((d) => d.kind === "notice_text");
  if (existing) {
    const sha = createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");
    if (existing.sha256 === sha && existing.parseStatus === "ready") {
      return existing.id;
    }
    // Notice text changed — replace so extract/analyze cite the latest summary.
    db.delete(documents).where(eq(documents.id, existing.id)).run();
  }

  const stored = await storeAndQueueDocument({
    orgId: opts.orgId,
    opportunityId: opts.opportunityId,
    filename: "sam-notice-text.txt",
    contentType: "text/plain",
    buffer: Buffer.from(text, "utf8"),
    createdBy: opts.createdBy,
    kind: "notice_text",
  });
  return stored.documentId;
}
