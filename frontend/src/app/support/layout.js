import { Logo } from "@/components/dashboard/logo";

export const metadata = { title: "Support" };

/** Customer portal frame: slim header + one centered column. */
export default function SupportLayout({ children }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-4 sm:px-6">
          <Logo href="/support" />
          <span className="text-muted-foreground text-xs">Help center</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">{children}</main>
      <footer className="text-muted-foreground py-6 text-center text-xs">
        Replies are written with AI assistance and reviewed by our team.
      </footer>
    </div>
  );
}
