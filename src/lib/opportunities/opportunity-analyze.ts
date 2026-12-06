/**
 * Background analysis for newly imported SAM notices.
 * Cost controls:
 *  - Heuristic extract first (no API)
 *  - OpenAI only when OPENAI_API_KEY set AND daily org budget remains
 *  - Cache by content hash so re-sync does not re-bill
 *  - Cap queued/processed per run
 */
import { createHash } from "crypto";
import { and, asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import {
  documentChunks,
  documents,
  jobs,
  opportunities,
  opportunityRequirements,
} from "@/lib/db/schema";
import {
  extractRequirementsHeuristic,
  extractRequirementsOpenAI,
} from "@/lib/analysis/extract";

const MAX_QUEUE_PER_SYNC = 100;
const MAX_PROCESS_PER_CRON = 40;
const MAX_OPENAI_PER_ORG_DAY = 25;
const HEURISTIC_ONLY_ENV = "BIDORA_ANALYZE_HEURISTIC_ONLY";

function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 32);
}

function opportunityText(row: {
  title: string;
  summary: string | null;
  agency: string | null;
  noticeType: string | null;
}): string {
  return [row.title, row.agency || "", row.noticeType || "", row.summary || ""]
    .join("\n")
    .slice(0, 12_000);
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function openaiUsedToday(orgId: string): number {
  try {
    const rows = db
      .select()
      .from(jobs)
      .where(and(eq(jobs.orgId, orgId), eq(jobs.kind, "opportunity_analyze")))
      .all();
    let n = 0;
    for (const j of rows) {
      if (!j.outputRef?.includes(`day:${todayKey()}`)) continue;
      if (j.outputRef.includes("openai:1")) n += 1;
    }
    return n;
  } catch {
    return 0;
  }
}

/** Enqueue analyze jobs for newly created opportunity ids (capped). */
export async function queueOpportunityAnalyses(
  orgId: string,
  opportunityIds: string[],
): Promise<number> {
  const unique = [...new Set(opportunityIds)].slice(0, MAX_QUEUE_PER_SYNC);
  let queued = 0;
  for (const opportunityId of unique) {
    try {
      const existing = db
        .select()
        .from(jobs)
        .where(
          and(eq(jobs.orgId, orgId), eq(jobs.kind, "opportunity_analyze")),
        )
        .all()
        .find(
          (j) =>
            j.inputRef === opportunityId &&
            (j.status === "queued" || j.status === "running"),
        );
      if (existing) continue;

      db.insert(jobs)
        .values({
          id: nanoid(),
          orgId,
          kind: "opportunity_analyze",
          status: "queued",
          inputRef: opportunityId,
          createdAt: new Date().toISOString(),
        })
        .run();
      queued += 1;
    } catch (err) {
      console.error(
        "[bidora] queue opportunity_analyze",
        opportunityId,
        err instanceof Error ? err.message : err,
      );
    }
  }
  return queued;
}

export async function processOpportunityAnalyzeJob(
  jobId: string,
): Promise<void> {
  const job = db.select().from(jobs).where(eq(jobs.id, jobId)).get();
  if (!job || job.kind !== "opportunity_analyze") return;
  if (!job.inputRef) return;

  db.update(jobs)
    .set({
      status: "running",
      startedAt: new Date().toISOString(),
    })
    .where(eq(jobs.id, jobId))
    .run();

  try {
    const row = db
      .select()
      .from(opportunities)
      .where(
        and(
          eq(opportunities.id, job.inputRef),
          eq(opportunities.orgId, job.orgId),
        ),
      )
      .get();
    if (!row) throw new Error("opportunity not found");

    // Prefer parsed solicitation document chunks when present.
    let text = opportunityText(row);
    const docs = db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.orgId, job.orgId),
          eq(documents.opportunityId, row.id),
        ),
      )
      .all()
      .filter((d) => d.parseStatus === "ready");
    if (docs.length > 0) {
      const docIds = new Set(docs.map((d) => d.id));
      const chunks = db
        .select()
        .from(documentChunks)
        .where(eq(documentChunks.orgId, job.orgId))
        .all()
        .filter((c) => docIds.has(c.documentId));
      const joined = chunks
        .map((c) => c.text)
        .join("\n")
        .slice(0, 24_000);
      if (joined.length > 80) text = joined;
    }
    const hash = contentHash(text);

    const prior = db
      .select()
      .from(opportunityRequirements)
      .where(
        and(
          eq(opportunityRequirements.orgId, job.orgId),
          eq(opportunityRequirements.opportunityId, row.id),
        ),
      )
      .all();

    const cached = prior.some((r) =>
      Boolean(r.citationText?.includes(`hash:${hash}`)),
    );
    if (cached) {
      db.update(jobs)
        .set({
          status: "succeeded",
          outputRef: `cached:1;hash:${hash};day:${todayKey()}`,
          finishedAt: new Date().toISOString(),
        })
        .where(eq(jobs.id, jobId))
        .run();
      return;
    }

    let usedOpenAI = false;
    let openaiError: string | undefined;
    let extracted = extractRequirementsHeuristic(text);

    const heuristicOnly =
      process.env[HEURISTIC_ONLY_ENV] === "1" ||
      process.env[HEURISTIC_ONLY_ENV] === "true";
    const openaiBudgetLeft =
      openaiUsedToday(job.orgId) < MAX_OPENAI_PER_ORG_DAY;
    const hasKey = Boolean(process.env.OPENAI_API_KEY?.trim());

    if (!heuristicOnly && hasKey && openaiBudgetLeft && text.length > 80) {
      try {
        const ai = await extractRequirementsOpenAI(text);
        if (ai.requirements.length > 0) {
          extracted = ai.requirements;
          usedOpenAI = true;
        } else {
          openaiError = ai.error || "OpenAI returned no cited requirements";
          console.warn(
            "[bidora] opportunity OpenAI analyze empty; keeping heuristic",
            openaiError,
          );
        }
      } catch (err) {
        openaiError =
          err instanceof Error ? err.message : "OpenAI analyze threw";
        console.error(
          "[bidora] opportunity OpenAI analyze failed; keeping heuristic",
          openaiError,
        );
      }
    } else if (!hasKey) {
      openaiError = "OPENAI_API_KEY missing";
    } else if (heuristicOnly) {
      openaiError = "BIDORA_ANALYZE_HEURISTIC_ONLY enabled";
    } else if (!openaiBudgetLeft) {
      openaiError = "daily OpenAI budget exhausted";
    } else if (text.length <= 80) {
      openaiError = "source text too short for OpenAI extract";
    }

    for (const r of prior.filter((p) => p.source !== "user")) {
      db.delete(opportunityRequirements)
        .where(eq(opportunityRequirements.id, r.id))
        .run();
    }

    for (const req of extracted.slice(0, 16)) {
      db.insert(opportunityRequirements)
        .values({
          id: nanoid(),
          orgId: job.orgId,
          opportunityId: row.id,
          category: req.category,
          label: req.label,
          detail: req.detail,
          isKnockout: req.isKnockout,
          citationText: `${req.citationText} · hash:${hash}`,
          confidence: req.confidence,
          source: usedOpenAI ? "ai" : "heuristic",
        })
        .run();
    }

    // Never invent a qualification fit from thin heuristic extracts.
    // Clear misleading provisional scores when evidence is insufficient.
    if (!usedOpenAI) {
      if (row.fitScore != null && row.fitScore <= 55) {
        db.update(opportunities)
          .set({
            fitScore: null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(opportunities.id, row.id))
          .run();
      }
    }

    const errTag = openaiError
      ? `;err:${openaiError.replace(/[;|\n]/g, " ").slice(0, 120)}`
      : "";
    db.update(jobs)
      .set({
        status: "succeeded",
        outputRef: `openai:${usedOpenAI ? 1 : 0};hash:${hash};count:${extracted.length};day:${todayKey()}${errTag}`,
        finishedAt: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId))
      .run();
  } catch (err) {
    db.update(jobs)
      .set({
        status: "failed",
        error: err instanceof Error ? err.message.slice(0, 400) : "failed",
        finishedAt: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId))
      .run();
  }
}

/** Drain queued opportunity_analyze jobs (cron / after sync). */
export async function drainOpportunityAnalyzeQueue(
  limit = MAX_PROCESS_PER_CRON,
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const queued = db
    .select()
    .from(jobs)
    .where(
      and(eq(jobs.kind, "opportunity_analyze"), eq(jobs.status, "queued")),
    )
    .orderBy(asc(jobs.createdAt))
    .all()
    .slice(0, limit);

  let succeeded = 0;
  let failed = 0;
  for (const j of queued) {
    await processOpportunityAnalyzeJob(j.id);
    const after = db.select().from(jobs).where(eq(jobs.id, j.id)).get();
    if (after?.status === "succeeded") succeeded += 1;
    else failed += 1;
  }
  return { processed: queued.length, succeeded, failed };
}
