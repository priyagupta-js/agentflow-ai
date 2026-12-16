import { MobileNav, Sidebar } from "@/components/dashboard/sidebar";

export const metadata = { title: { default: "Dashboard", template: "%s · AgentFlow AI" } };

/**
 * Frame for every /dashboard/* page: sidebar on the left, scrolling content on the right.
 * min-w-0 on <main> lets wide tables scroll inside it instead of stretching the page.
 */
export default function DashboardLayout({ children }) {
  return (
    <div className="flex min-h-svh">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <MobileNav />
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
