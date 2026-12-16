import { category, priority, replyStatus, sentiment, ticketStatus, toneClasses } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** Small colored label. `dot` adds a status dot; `pulse` animates it (in-progress states). */
export function ToneBadge({ tone = "neutral", dot, pulse, className, children }) {
  const t = toneClasses[tone];
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        t.badge,
        className,
      )}
    >
      {dot && (
        <span className="relative flex size-1.5">
          {pulse && <span className={cn("absolute size-full animate-ping rounded-full opacity-75", t.dot)} />}
          <span className={cn("relative size-1.5 rounded-full", t.dot)} />
        </span>
      )}
      {children}
    </span>
  );
}

export function TicketStatusBadge({ status }) {
  const meta = ticketStatus[status] ?? { label: status, tone: "neutral" };
  return (
    <ToneBadge tone={meta.tone} dot pulse={status === "processing"}>
      {meta.label}
    </ToneBadge>
  );
}

export function ReplyStatusBadge({ status }) {
  const meta = replyStatus[status];
  return (
    <ToneBadge tone={meta.tone} dot>
      {meta.label}
    </ToneBadge>
  );
}

/** Classification badges show a muted dash until the Classifier agent fills them in (Phase 5). */
export function PriorityBadge({ value }) {
  if (!value) return <span className="text-muted-foreground text-xs">—</span>;
  return <ToneBadge tone={priority[value].tone}>{priority[value].label}</ToneBadge>;
}

export function SentimentBadge({ value }) {
  if (!value) return null;
  return <ToneBadge tone={sentiment[value].tone}>{sentiment[value].label}</ToneBadge>;
}

export function CategoryBadge({ value }) {
  if (!value) return <span className="text-muted-foreground text-xs">—</span>;
  return <ToneBadge tone="neutral">{category[value]}</ToneBadge>;
}
