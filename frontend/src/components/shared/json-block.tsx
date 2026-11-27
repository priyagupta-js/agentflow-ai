import { cn } from "@/lib/utils";

import { CopyButton } from "./copy-button";

/** Read-only, pretty-printed JSON with a copy action (agent inputs/outputs). */
export function JsonBlock({ value, label, className }: { value: unknown; label: string; className?: string }) {
  const text = JSON.stringify(value ?? null, null, 2);
  return (
    <div className={cn("bg-background/60 relative rounded-lg ring-1 ring-white/5", className)}>
      <div className="flex items-center justify-between border-b border-white/5 px-3 py-1">
        <span className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">{label}</span>
        <CopyButton value={text} label={`Copy ${label.toLowerCase()}`} />
      </div>
      <pre className="max-h-72 overflow-auto p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-zinc-300">{text}</pre>
    </div>
  );
}
