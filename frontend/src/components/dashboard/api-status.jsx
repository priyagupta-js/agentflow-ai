"use client";

import { useEffect, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getHealth } from "@/lib/api";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";

const CHECK_EVERY_MS = 30_000;

/** Small "API connected" light in the sidebar, re-checked every 30 s. */
export function ApiStatus() {
  const [health, setHealth] = useState({ state: "checking" });

  useEffect(() => {
    let ignore = false;
    const check = () =>
      getHealth().then(
        (data) => !ignore && setHealth({ state: "online", data }),
        () => !ignore && setHealth({ state: "offline" }),
      );
    check();
    const id = setInterval(check, CHECK_EVERY_MS);
    return () => {
      ignore = true;
      clearInterval(id);
    };
  }, []);

  const styles = {
    checking: ["bg-zinc-500", "Connecting…"],
    online: ["bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400/70", "API connected"],
    offline: ["bg-red-400", "API offline"],
  }[health.state];

  return (
    <Tooltip>
      <TooltipTrigger render={<div className="text-muted-foreground flex items-center gap-2 px-2 py-1 text-[11px]" />}>
        <span className={cn("size-1.5 rounded-full", styles[0])} />
        {styles[1]}
      </TooltipTrigger>
      <TooltipContent side="right">
        {health.state === "online" ? `${health.data.app} v${health.data.version} · ${health.data.env}` : config.apiUrl}
      </TooltipContent>
    </Tooltip>
  );
}
