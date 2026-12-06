import { redirect } from "next/navigation";

/** Legacy /assistant → Bidora Intelligence (chat remains a secondary view). */
export default async function AssistantRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{
    opportunityId?: string;
    threadId?: string;
    view?: string;
  }>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  if (sp.opportunityId) params.set("opportunityId", sp.opportunityId);
  if (sp.threadId) params.set("threadId", sp.threadId);
  params.set("view", sp.view === "analysis" ? "analysis" : "chat");
  redirect(`/intelligence?${params.toString()}`);
}
