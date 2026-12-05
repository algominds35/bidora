import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { aiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  documentChunks,
  documents,
  jobs,
  opportunityRequirements,
} from "@/lib/db/schema";

function uploadsRoot() {
  const root = path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "uploads");
  fs.mkdirSync(root, { recursive: true });
  return root;
}

function chunkText(text: string, size = 1200): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const chunks: string[] = [];
  for (let i = 0; i < cleaned.length; i += size) {
    chunks.push(cleaned.slice(i, i + size));
  }
  return chunks;
}

async function extractPlainText(
  buffer: Buffer,
  contentType: string,
  filename: string,
): Promise<{ text: string; pageCount: number | null }> {
  const lower = filename.toLowerCase();
  if (
    contentType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md")
  ) {
    return { text: buffer.toString("utf8"), pageCount: 1 };
  }

  if (
    contentType.includes("word") ||
    lower.endsWith(".docx")
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value || "", pageCount: null };
  }

  if (contentType === "application/pdf" || lower.endsWith(".pdf")) {
    try {
      const mod = await import("pdf-parse");
      const PDFParse = (mod as { PDFParse?: new (opts: { data: Buffer }) => {
        getText: () => Promise<{ text?: string; total?: number }>;
        destroy?: () => Promise<void>;
      } }).PDFParse;
      if (!PDFParse) {
        throw new Error("pdf-parse PDFParse export missing");
      }
      const parser = new PDFParse({ data: buffer });
      const result = await parser.getText();
      if (parser.destroy) await parser.destroy();
      return {
        text: result.text || "",
        pageCount: result.total ?? null,
      };
    } catch (err) {
      throw new Error(
        `PDF parse failed: ${err instanceof Error ? err.message : "unknown"}`,
      );
    }
  }

  throw new Error(
    `Unsupported file type for ingest: ${contentType || filename}. Use PDF, DOCX, or TXT.`,
  );
}

/** Heuristic requirement extraction when no AI key — clearly labeled. */
function heuristicRequirements(text: string): Array<{
  category: string;
  label: string;
  detail: string;
  isKnockout: boolean;
  citationText: string;
  confidence: number;
}> {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out: Array<{
    category: string;
    label: string;
    detail: string;
    isKnockout: boolean;
    citationText: string;
    confidence: number;
  }> = [];

  for (const line of lines.slice(0, 200)) {
    const lower = line.toLowerCase();
    if (/shall|must|required|mandatory/.test(lower) && line.length < 280) {
      out.push({
        category: "eligibility",
        label: line.slice(0, 80),
        detail: line,
        isKnockout: /shall|must|mandatory/.test(lower),
        citationText: line.slice(0, 240),
        confidence: 0.35,
      });
    }
    if (/evaluation factor|selection criteria|sf[\s-]?330/.test(lower)) {
      out.push({
        category: "evaluation",
        label: line.slice(0, 80),
        detail: line,
        isKnockout: false,
        citationText: line.slice(0, 240),
        confidence: 0.4,
      });
    }
    if (out.length >= 12) break;
  }
  return out;
}

export async function storeAndQueueDocument(opts: {
  orgId: string;
  opportunityId: string;
  filename: string;
  contentType: string;
  buffer: Buffer;
  createdBy: string;
  kind?: string;
}) {
  const sha256 = createHash("sha256").update(opts.buffer).digest("hex");
  const storageKey = `org/${opts.orgId}/opportunities/${opts.opportunityId}/${nanoid()}-${opts.filename}`;
  const abs = path.join(uploadsRoot(), storageKey);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, opts.buffer);

  const docId = nanoid();
  db.insert(documents)
    .values({
      id: docId,
      orgId: opts.orgId,
      opportunityId: opts.opportunityId,
      kind: opts.kind || "solicitation",
      filename: opts.filename,
      contentType: opts.contentType || "application/octet-stream",
      storageKey,
      byteSize: opts.buffer.byteLength,
      sha256,
      parseStatus: "pending",
      createdBy: opts.createdBy,
    })
    .run();

  const jobId = nanoid();
  db.insert(jobs)
    .values({
      id: jobId,
      orgId: opts.orgId,
      kind: "ingest_parse",
      status: "queued",
      inputRef: JSON.stringify({ documentId: docId }),
    })
    .run();

  // Process async-style but inline for local Phase 2 (job model + status)
  void processIngestJob(jobId).catch(() => undefined);

  return { documentId: docId, jobId };
}

export async function processIngestJob(jobId: string) {
  const job = db.select().from(jobs).where(eq(jobs.id, jobId)).get();
  if (!job) return;

  db.update(jobs)
    .set({ status: "running", startedAt: new Date().toISOString() })
    .where(eq(jobs.id, jobId))
    .run();

  try {
    const input = JSON.parse(job.inputRef || "{}") as { documentId?: string };
    if (!input.documentId) throw new Error("Missing documentId");

    const doc = db
      .select()
      .from(documents)
      .where(eq(documents.id, input.documentId))
      .get();
    if (!doc) throw new Error("Document not found");

    const abs = path.join(uploadsRoot(), doc.storageKey);
    const buffer = fs.readFileSync(abs);
    const { text, pageCount } = await extractPlainText(
      buffer,
      doc.contentType,
      doc.filename,
    );

    const chunks = chunkText(text);
    // clear previous chunks for re-parse
    // (simple delete by document)
    const existing = db
      .select()
      .from(documentChunks)
      .where(eq(documentChunks.documentId, doc.id))
      .all();
    for (const c of existing) {
      db.delete(documentChunks).where(eq(documentChunks.id, c.id)).run();
    }

    chunks.forEach((chunk, idx) => {
      db.insert(documentChunks)
        .values({
          id: nanoid(),
          orgId: doc.orgId,
          documentId: doc.id,
          pageFrom: 1,
          pageTo: pageCount || 1,
          chunkIndex: idx,
          text: chunk,
          tokenCount: Math.ceil(chunk.length / 4),
        })
        .run();
    });

    db.update(documents)
      .set({
        parseStatus: chunks.length ? "ready" : "failed",
        pageCount: pageCount,
      })
      .where(eq(documents.id, doc.id))
      .run();

    // Extraction job
    const extractJobId = nanoid();
    db.insert(jobs)
      .values({
        id: extractJobId,
        orgId: doc.orgId,
        kind: "extract_requirements",
        status: "queued",
        inputRef: JSON.stringify({
          documentId: doc.id,
          opportunityId: doc.opportunityId,
        }),
      })
      .run();

    await processExtractJob(extractJobId);

    db.update(jobs)
      .set({
        status: "succeeded",
        finishedAt: new Date().toISOString(),
        outputRef: JSON.stringify({ chunks: chunks.length }),
      })
      .where(eq(jobs.id, jobId))
      .run();
  } catch (err) {
    db.update(jobs)
      .set({
        status: "failed",
        error: err instanceof Error ? err.message : "ingest failed",
        finishedAt: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId))
      .run();

    try {
      const input = JSON.parse(job.inputRef || "{}") as { documentId?: string };
      if (input.documentId) {
        db.update(documents)
          .set({ parseStatus: "failed" })
          .where(eq(documents.id, input.documentId))
          .run();
      }
    } catch {
      /* ignore */
    }
  }
}

export async function processExtractJob(jobId: string) {
  const job = db.select().from(jobs).where(eq(jobs.id, jobId)).get();
  if (!job) return;

  db.update(jobs)
    .set({ status: "running", startedAt: new Date().toISOString() })
    .where(eq(jobs.id, jobId))
    .run();

  try {
    const input = JSON.parse(job.inputRef || "{}") as {
      documentId?: string;
      opportunityId?: string;
    };
    if (!input.documentId || !input.opportunityId) {
      throw new Error("Missing document/opportunity");
    }

    const chunks = db
      .select()
      .from(documentChunks)
      .where(eq(documentChunks.documentId, input.documentId))
      .all();
    const text = chunks.map((c) => c.text).join("\n");

    if (aiConfigured()) {
      // Provider call would go here — keep honest if keys present but client not wired yet
      db.update(jobs)
        .set({
          status: "failed",
          error:
            "AI key present but Bidora extraction provider adapter is not fully wired yet. Heuristic extraction used as fallback.",
          model: process.env.OPENAI_API_KEY ? "openai" : "anthropic",
          promptVersion: "phase2-scaffold",
          finishedAt: new Date().toISOString(),
        })
        .where(eq(jobs.id, jobId))
        .run();
    }

    const reqs = heuristicRequirements(text);
    for (const r of reqs) {
      const citation = chunks.find((c) => c.text.includes(r.citationText.slice(0, 40)));
      db.insert(opportunityRequirements)
        .values({
          id: nanoid(),
          orgId: job.orgId,
          opportunityId: input.opportunityId,
          category: r.category,
          label: r.label,
          detail: r.detail,
          isKnockout: r.isKnockout,
          citationChunkId: citation?.id ?? null,
          citationText: r.citationText,
          confidence: r.confidence,
          source: aiConfigured() ? "ai" : "heuristic",
        })
        .run();
    }

    if (!aiConfigured()) {
      db.update(jobs)
        .set({
          status: "succeeded",
          finishedAt: new Date().toISOString(),
          outputRef: JSON.stringify({
            requirements: reqs.length,
            mode: "heuristic",
            note: "No OPENAI_API_KEY / ANTHROPIC_API_KEY — heuristic extraction only",
          }),
          promptVersion: "heuristic-v1",
        })
        .where(eq(jobs.id, jobId))
        .run();
    }
  } catch (err) {
    db.update(jobs)
      .set({
        status: "failed",
        error: err instanceof Error ? err.message : "extract failed",
        finishedAt: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId))
      .run();
  }
}
