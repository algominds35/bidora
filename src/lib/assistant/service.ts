import { and, asc, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { aiConfigured } from "@/lib/auth/config";
import { db } from "@/lib/db";
import {
  assistantMessages,
  assistantThreads,
  documentChunks,
  documents,
  opportunities,
  opportunityRequirements,
  orgs,
  projects,
} from "@/lib/db/schema";

export type Citation = {
  kind: "requirement" | "document_chunk" | "opportunity" | "project" | "firm";
  label: string;
  refId?: string;
  excerpt?: string;
};

/**
 * Industry AI assistant scoped to org + optional solicitation.
 * Never auto-modifies verified library data — answers only.
 * Without AI keys: deterministic retrieval answer with citations.
 */
export async function askAssistant(opts: {
  orgId: string;
  userId: string;
  opportunityId?: string | null;
  question: string;
  threadId?: string | null;
}): Promise<{
  threadId: string;
  answer: string;
  citations: Citation[];
  model: string;
  aiLive: boolean;
}> {
  const question = opts.question.trim();
  if (!question) throw new Error("Question required");

  let threadId = opts.threadId || null;
  if (threadId) {
    const t = db
      .select()
      .from(assistantThreads)
      .where(
        and(
          eq(assistantThreads.id, threadId),
          eq(assistantThreads.orgId, opts.orgId),
        ),
      )
      .get();
    if (!t) threadId = null;
  }
  if (!threadId) {
    threadId = nanoid();
    db.insert(assistantThreads)
      .values({
        id: threadId,
        orgId: opts.orgId,
        opportunityId: opts.opportunityId || null,
        createdBy: opts.userId,
        title: question.slice(0, 80),
      })
      .run();
  }

  db.insert(assistantMessages)
    .values({
      id: nanoid(),
      threadId,
      orgId: opts.orgId,
      role: "user",
      content: question,
    })
    .run();

  const { answer, citations, model, aiLive } = await generateAnswer(opts);

  db.insert(assistantMessages)
    .values({
      id: nanoid(),
      threadId,
      orgId: opts.orgId,
      role: "assistant",
      content: answer,
      citations: JSON.stringify(citations),
      model,
    })
    .run();

  return { threadId, answer, citations, model, aiLive };
}

async function generateAnswer(opts: {
  orgId: string;
  opportunityId?: string | null;
  question: string;
}): Promise<{
  answer: string;
  citations: Citation[];
  model: string;
  aiLive: boolean;
}> {
  const org = db.select().from(orgs).where(eq(orgs.id, opts.orgId)).get();
  const citations: Citation[] = [];
  const contextParts: string[] = [];

  if (org) {
    citations.push({
      kind: "firm",
      label: `Firm: ${org.name}`,
      refId: org.id,
      excerpt: `UEI ${org.uei || "(missing)"} · SAM ${org.samRegistrationStatus || "(unknown)"}`,
    });
    contextParts.push(
      `Firm ${org.name}; UEI ${org.uei || "n/a"}; disciplines ${org.disciplines || "[]"}`,
    );
  }

  const opp = opts.opportunityId
    ? db
        .select()
        .from(opportunities)
        .where(
          and(
            eq(opportunities.id, opts.opportunityId),
            eq(opportunities.orgId, opts.orgId),
          ),
        )
        .get()
    : null;

  if (opp) {
    citations.push({
      kind: "opportunity",
      label: opp.title,
      refId: opp.id,
      excerpt: (opp.summary || "").slice(0, 240),
    });
    contextParts.push(
      `Opportunity: ${opp.title}; agency ${opp.agency}; due ${opp.dueAt}; summary: ${opp.summary}`,
    );

    const reqs = db
      .select()
      .from(opportunityRequirements)
      .where(eq(opportunityRequirements.opportunityId, opp.id))
      .all()
      .slice(0, 8);
    for (const r of reqs) {
      citations.push({
        kind: "requirement",
        label: r.label,
        refId: r.id,
        excerpt: r.detail || r.citationText || undefined,
      });
      contextParts.push(`Requirement [${r.category}]: ${r.label} — ${r.detail || ""}`);
    }

    const docs = db
      .select()
      .from(documents)
      .where(eq(documents.opportunityId, opp.id))
      .all()
      .slice(0, 3);
    for (const d of docs) {
      const chunks = db
        .select()
        .from(documentChunks)
        .where(eq(documentChunks.documentId, d.id))
        .orderBy(asc(documentChunks.chunkIndex))
        .limit(2)
        .all();
      for (const c of chunks) {
        citations.push({
          kind: "document_chunk",
          label: `${d.filename} p.${c.pageFrom}`,
          refId: c.id,
          excerpt: c.text.slice(0, 200),
        });
        contextParts.push(`Doc ${d.filename}: ${c.text.slice(0, 400)}`);
      }
    }
  }

  const q = opts.question.toLowerCase();
  if (q.includes("project") || q.includes("past performance") || q.includes("section f")) {
    const projs = db
      .select()
      .from(projects)
      .where(eq(projects.orgId, opts.orgId))
      .orderBy(desc(projects.completenessScore))
      .limit(5)
      .all();
    for (const p of projs) {
      citations.push({
        kind: "project",
        label: p.name,
        refId: p.id,
        excerpt: p.scopeSummary?.slice(0, 160) || undefined,
      });
      contextParts.push(
        `Project ${p.name} (${p.reviewStatus}): ${p.ownerClient} ${p.completionYear}`,
      );
    }
  }

  const live = aiConfigured();
  if (live) {
    try {
      const liveAnswer = await callLiveModel(opts.question, contextParts.join("\n"));
      if (liveAnswer) {
        return {
          answer:
            liveAnswer +
            "\n\n— Draft only. Verify against source. Bidora does not auto-modify verified library data.",
          citations,
          model: process.env.OPENAI_API_KEY ? "openai" : "anthropic",
          aiLive: true,
        };
      }
    } catch {
      // fall through to retrieval answer
    }
  }

  const answer = [
    live
      ? "AI provider call failed or returned empty — using retrieval answer."
      : "AI keys not configured (OPENAI_API_KEY / ANTHROPIC_API_KEY). Showing grounded retrieval answer only.",
    "",
    `Question: ${opts.question}`,
    "",
    opp
      ? `Scoped to solicitation “${opp.title}”${opp.isSynthetic ? " [SYNTHETIC DEMO]" : ""}.`
      : "No solicitation selected — firm/library context only.",
    "",
    citations.length
      ? "Relevant source-linked context:"
      : "No matching requirements/documents found in this workspace yet.",
    ...citations.map(
      (c, i) =>
        `${i + 1}. [${c.kind}] ${c.label}${c.excerpt ? ` — ${c.excerpt}` : ""}`,
    ),
    "",
    "This assistant never edits verified projects, people, or firm profile fields. Use library/settings screens to change data.",
  ].join("\n");

  return {
    answer,
    citations,
    model: "retrieval-local",
    aiLive: false,
  };
}

async function callLiveModel(
  question: string,
  context: string,
): Promise<string | null> {
  if (process.env.OPENAI_API_KEY?.trim()) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are Bidora’s US A/E public-procurement assistant. Answer only from provided context. Cite sources by label. Never invent qualifications, licenses, or signatures. Do not instruct data mutations.",
          },
          {
            role: "user",
            content: `Context:\n${context.slice(0, 12000)}\n\nQuestion: ${question}`,
          },
        ],
        temperature: 0.2,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || null;
  }
  return null;
}

export function listThreadMessages(orgId: string, threadId: string) {
  return db
    .select()
    .from(assistantMessages)
    .where(
      and(
        eq(assistantMessages.threadId, threadId),
        eq(assistantMessages.orgId, orgId),
      ),
    )
    .orderBy(asc(assistantMessages.createdAt))
    .all();
}
