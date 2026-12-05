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

  // Onboarding route renders without full shell chrome for focus
  // but still needs auth — handled per-page when orgId empty.

  if (!session.orgId) {
    return <>{children}</>;
  }

  // Vercel /tmp SQLite: heal org rows when the JWT landed on a fresh instance
  reconcileDbSession(session);

  return (
    <div className="flex h-screen overflow-hidden">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <AppSidebar
        orgName={session.orgName}
        isDemo={session.isDemo}
        role={session.role}
        fullName={session.fullName}
      />
      <div className="flex min-w-0 flex-1 flex-col bg-[linear-gradient(180deg,rgba(245,247,246,0.2),transparent_120px)]">
        <ConnectionBanner />
        <Topbar session={session} />
        <main
          id="main-content"
          className="flex-1 overflow-y-auto px-5 py-6 md:px-8"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
