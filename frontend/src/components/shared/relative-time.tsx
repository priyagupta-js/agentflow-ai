"use client";

import { useEffect, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { absoluteTime, parseApiDate, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const TICK_MS = 30_000;

/** "5 minutes ago" that keeps itself current, with the exact timestamp on hover. */
export function RelativeTime({ value, className }: { value: string; className?: string }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <time
            dateTime={parseApiDate(value).toISOString()}
            className={cn("text-muted-foreground tabular whitespace-nowrap", className)}
          />
        }
      >
        {timeAgo(value)}
      </TooltipTrigger>
      <TooltipContent>{absoluteTime(value)}</TooltipContent>
    </Tooltip>
  );
}
