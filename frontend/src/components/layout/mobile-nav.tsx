"use client";

import { Menu, Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { NAV, isActive } from "./nav";

/** Compact top bar replacing the sidebar on small screens. */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <header className="bg-sidebar/95 border-sidebar-border sticky top-0 z-30 flex h-12 items-center gap-2 border-b px-4 backdrop-blur md:hidden">
      <Link href="/" className="flex items-center gap-2">
        <span className="flex size-6 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-violet-600">
          <Workflow className="size-3.5 text-white" />
        </span>
        <span className="text-sm font-semibold">AgentFlow</span>
      </Link>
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
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
