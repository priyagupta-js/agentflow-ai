"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useHealth } from "@/lib/api/hooks";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";

export function ApiStatus() {
  const { data, isError, isPending } = useHealth();
  const online = !!data && data.status === "ok";

  const dot = isPending ? "bg-zinc-500" : online ? "bg-emerald-400" : "bg-red-400";
  const label = isPending ? "Connecting…" : online ? "API connected" : "API offline";

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div className="text-muted-foreground flex items-center gap-2 rounded-md px-2 py-1 text-[11px]" />
        }
      >
        <span className={cn("size-1.5 rounded-full", dot, online && "shadow-[0_0_6px] shadow-emerald-400/70")} />
        <span>{label}</span>
        {data && (
          <span className="ml-auto rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase">
            {data.pipeline_mode}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent side="right">
        {isError || !online ? (
          <>Can&apos;t reach {config.apiUrl}</>
        ) : (
          <>
            {config.apiUrl} · v{data?.version} · {data?.env}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
