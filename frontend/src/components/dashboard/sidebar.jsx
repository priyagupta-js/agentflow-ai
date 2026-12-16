"use client";

import { ExternalLink, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

import { ApiStatus } from "./api-status";
import { Logo } from "./logo";
import { NAV, isActive } from "./nav";
import { ReviewerIdentity } from "./reviewer-identity";

/** Desktop sidebar: full height, stays in place while the page scrolls. */
export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="bg-sidebar border-sidebar-border sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r md:flex">
      <div className="flex h-14 items-center px-4">
        <Logo href="/dashboard" />
        <span className="text-muted-foreground ml-auto rounded border border-white/10 px-1.5 text-[10px] font-medium">
          Support
        </span>
      </div>

      <nav aria-label="Dashboard" className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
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
              <Icon className={cn("size-4 shrink-0", active ? "text-indigo-400" : "text-muted-foreground")} />
              {label}
            </Link>
          );
        })}

        <Separator className="my-2 opacity-60" />
        <Link
          href="/support"
          target="_blank"
          className="text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors"
        >
          <ExternalLink className="text-muted-foreground size-4" />
          Customer portal
        </Link>
      </nav>

      <div className="space-y-1 p-2">
        <ApiStatus />
        <Separator className="my-1 opacity-60" />
        <ReviewerIdentity />
      </div>
    </aside>
  );
}

/** Mobile: compact top bar with a menu instead of the sidebar. */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <header className="bg-sidebar/95 border-sidebar-border sticky top-0 z-30 flex h-12 items-center border-b px-4 backdrop-blur md:hidden">
      <Logo href="/dashboard" />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Open menu" />}>
          <Menu />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {NAV.map(({ href, label, icon: Icon }) => (
            <DropdownMenuItem
              key={href}
              onClick={() => router.push(href)}
              className={cn(isActive(pathname, href) && "text-indigo-300")}
            >
              <Icon />
              {label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => window.open("/support", "_blank")}>
            <ExternalLink />
            Customer portal
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
