import { Workflow } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function Logo({ href = "/", className }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/30">
        <Workflow className="size-4 text-white" />
      </span>
      <span className="text-sm font-semibold tracking-tight">AgentFlow</span>
    </Link>
  );
}
