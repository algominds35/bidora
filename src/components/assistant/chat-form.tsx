"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  askAssistantAction,
  type ActionState,
} from "@/lib/assistant/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const initial: ActionState = {};

export function AssistantChat({
  opportunityId,
  threadId,
  opportunities,
  initialMessages,
}: {
  opportunityId: string | null;
  threadId: string | null;
  opportunities: Array<{ id: string; title: string }>;
  initialMessages: Array<{
    id: string;
    role: string;
    content: string;
    citations: string | null;
    model: string | null;
  }>;
}) {
  const [state, action, pending] = useActionState(askAssistantAction, initial);
  const router = useRouter();

  useEffect(() => {
    if (state.threadId && state.threadId !== threadId) {
      const params = new URLSearchParams();
      params.set("threadId", state.threadId);
      if (opportunityId) params.set("opportunityId", opportunityId);
      router.replace(`/assistant?${params.toString()}`);
      router.refresh();
    }
  }, [state.threadId, threadId, opportunityId, router]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
      <div className="space-y-4 rounded-xl border border-[var(--forest)]/10 bg-white/70 p-4">
        <div className="max-h-[420px] space-y-3 overflow-y-auto">
          {initialMessages.length === 0 && !state.answer ? (
            <p className="text-sm text-[var(--charcoal)]/55">
              Ask about evaluation factors, SF 330 fit, or firm gaps. Answers
              cite local requirements/documents when available.
            </p>
          ) : null}
          {initialMessages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-[var(--forest)]/8"
                  : "border border-[var(--forest)]/10 bg-[var(--cloud)]"
              }`}
            >
              <p className="mb-1 text-[10px] uppercase tracking-wide text-[var(--charcoal)]/45">
                {m.role}
                {m.model ? ` · ${m.model}` : ""}
              </p>
              <pre className="whitespace-pre-wrap font-sans">{m.content}</pre>
            </div>
          ))}
          {state.answer ? (
            <div className="rounded-lg border border-[var(--mint)]/40 bg-[var(--mint)]/10 px-3 py-2 text-sm">
              <p className="mb-1 text-[10px] uppercase tracking-wide">
                Latest answer
              </p>
              <pre className="whitespace-pre-wrap font-sans">{state.answer}</pre>
            </div>
          ) : null}
        </div>

        <form action={action} className="space-y-3 border-t border-[var(--forest)]/10 pt-3">
          <input type="hidden" name="threadId" value={threadId || ""} />
          <div className="space-y-1">
            <Label htmlFor="opportunityId">Solicitation scope</Label>
            <select
              id="opportunityId"
              name="opportunityId"
              defaultValue={opportunityId || ""}
              className="h-10 w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 text-sm"
            >
              <option value="">Firm / library only</option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </div>
          <textarea
            name="question"
            required
            rows={3}
            placeholder="e.g. Which knockout requirements do we still lack evidence for?"
            className="w-full rounded-lg border border-[var(--forest)]/15 bg-white px-3 py-2 text-sm"
          />
          {state.error ? (
            <p className="text-sm text-red-700">{state.error}</p>
          ) : null}
          {state.message ? (
            <p className="text-xs text-[var(--charcoal)]/55">{state.message}</p>
          ) : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Thinking…" : "Ask"}
          </Button>
        </form>
      </div>

      <aside className="space-y-3 rounded-xl border border-dashed border-[var(--forest)]/20 bg-[var(--cloud)] p-4 text-sm text-[var(--charcoal)]/70">
        <h2 className="font-[family-name:var(--font-display)] text-lg text-[var(--forest)]">
          Guardrails
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Does not invent licenses, signatures, or past performance.</li>
          <li>Does not write to verified project/people/firm records.</li>
          <li>Citations link to requirements, docs, or library rows when found.</li>
          <li>Without AI keys, answers are retrieval-only and labeled.</li>
        </ul>
      </aside>
    </div>
  );
}
