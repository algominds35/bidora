"use server";

import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { askAssistant } from "@/lib/assistant/service";

export type ActionState = {
  error?: string;
  ok?: boolean;
  message?: string;
  answer?: string;
  threadId?: string;
};

export async function askAssistantAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session?.orgId) return { error: "Unauthorized" };
  authorize(session, "content.view");

  const question = String(formData.get("question") || "").trim();
  if (!question) return { error: "Ask a question." };
  const opportunityId = String(formData.get("opportunityId") || "") || null;
  const threadId = String(formData.get("threadId") || "") || null;

  try {
    const result = await askAssistant({
      orgId: session.orgId,
      userId: session.userId,
      opportunityId,
      question,
      threadId,
    });
    revalidatePath("/assistant");
    revalidatePath("/intelligence");
    if (opportunityId) revalidatePath(`/opportunities/${opportunityId}`);
    return {
      ok: true,
      answer: result.answer,
      threadId: result.threadId,
      message: result.aiLive
        ? "Live model answer (draft — verify against source)."
        : "Retrieval answer (AI keys not connected or live call unavailable).",
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Assistant failed" };
  }
}
