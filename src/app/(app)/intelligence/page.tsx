import { redirect } from "next/navigation";

/** /intelligence → Bidora Intelligence workspace (canonical UI at /assistant). */
export default async function IntelligenceRedirectPage({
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
  if (sp.view) params.set("view", sp.view);
  const q = params.toString();
  redirect(q ? `/assistant?${q}` : "/assistant");
}
