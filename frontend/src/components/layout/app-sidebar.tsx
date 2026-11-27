"use client";

import { Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Separator } from "@/components/ui/separator";
import { useResponses } from "@/lib/api/hooks";
import { cn } from "@/lib/utils";

import { ApiStatus } from "./api-status";
import { NAV, isActive } from "./nav";
import { ReviewerIdentity } from "./reviewer-identity";

export function AppSidebar() {
  const pathname = usePathname();
  const pending = useResponses("pending_approval", 1, 0).data?.total ?? 0;

  return (
    <aside className="bg-sidebar border-sidebar-border sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r md:flex">
      <Link href="/" className="flex h-14 items-center gap-2.5 px-4">
        <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30">
          <Workflow className="size-4 text-white" />
        </span>
        <span className="text-sm font-semibold tracking-tight">AgentFlow</span>
        <span className="text-muted-foreground ml-auto rounded border border-white/10 px-1.5 text-[10px] font-medium">
          AI
        </span>
      </Link>

      <nav aria-label="Main" className="flex-1 space-y-0.5 px-2 py-2">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-indigo-400" : "text-muted-foreground group-hover:text-sidebar-foreground",
                )}
              />
              {label}
              {href === "/approvals" && pending > 0 && (
                <span className="tabular ml-auto rounded-full bg-amber-500/15 px-1.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-400/25">
                  {pending}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 p-2">
        <ApiStatus />
        <Separator className="my-1 opacity-60" />
        <ReviewerIdentity />
      </div>
    </aside>
  );
}
