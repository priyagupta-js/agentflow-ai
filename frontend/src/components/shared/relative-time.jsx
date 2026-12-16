"use client";

import { useEffect, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

const REFRESH_MS = 30_000;

/** "5 minutes ago" that stays current, with the exact date on hover. */
export function RelativeTime({ value, className }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <Tooltip>
      <TooltipTrigger
        render={<time dateTime={value} className={cn("text-muted-foreground tabular whitespace-nowrap", className)} />}
      >
        {timeAgo(value)}
      </TooltipTrigger>
      <TooltipContent>{formatDate(value)}</TooltipContent>
    </Tooltip>
  );
}
