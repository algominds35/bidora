import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { reconcileDbSession } from "@/lib/db";
import { AppSidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ConnectionBanner } from "@/components/shell/connection-banner";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!session.orgId) {
    return <>{children}</>;
  }

  try {
    reconcileDbSession(session);
  } catch (err) {
    console.error(
      "[bidora] reconcileDbSession",
      err instanceof Error ? err.message : err,
    );
  }

  return (
    <div className="flex h-screen max-w-[100vw] overflow-hidden bg-[var(--cloud)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <AppSidebar
        orgName={session.orgName}
        isDemo={session.isDemo}
        role={session.role}
        fullName={session.fullName}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <ConnectionBanner />
        <Topbar session={session} />
        <main
          id="main-content"
          className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-4 md:px-5"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
