import { cn } from "@/lib/utils";
import type {
  ExecutionStatus,
  Priority,
  QAVerdict,
  ResponseStatus,
  RunStatus,
  Sentiment,
  TicketStatus,
} from "@/lib/api/types";
import {
  executionStatusMeta,
  priorityMeta,
  responseStatusMeta,
  runStatusMeta,
  sentimentMeta,
  ticketStatusMeta,
  type Tone,
  toneClasses,
  verdictMeta,
} from "@/lib/labels";

interface ToneBadgeProps {
  tone: Tone;
  children: React.ReactNode;
  /** Leading status dot. `pulse` animates it for in-progress states. */
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}

export function ToneBadge({ tone, children, dot, pulse, className }: ToneBadgeProps) {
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
          {pulse && (
            <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-75", t.dot)} />
          )}
          <span className={cn("relative inline-flex size-1.5 rounded-full", t.dot)} />
        </span>
      )}
      {children}
    </span>
  );
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const m = ticketStatusMeta[status];
  return (
    <ToneBadge tone={m.tone} dot pulse={status === "processing"}>
      {m.label}
    </ToneBadge>
  );
}

export function PriorityBadge({ priority }: { priority: Priority | null | undefined }) {
  if (!priority) return <span className="text-muted-foreground text-xs">—</span>;
  const m = priorityMeta[priority];
  return <ToneBadge tone={m.tone}>{m.label}</ToneBadge>;
}

export function SentimentBadge({ sentiment }: { sentiment: Sentiment | null | undefined }) {
  if (!sentiment) return null;
  const m = sentimentMeta[sentiment];
  return <ToneBadge tone={m.tone}>{m.label}</ToneBadge>;
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const m = runStatusMeta[status];
  return (
    <ToneBadge tone={m.tone} dot pulse={status === "running" || status === "queued"}>
      {m.label}
    </ToneBadge>
  );
}

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  const m = executionStatusMeta[status];
  return (
    <ToneBadge tone={m.tone} dot pulse={status === "running"}>
      {m.label}
    </ToneBadge>
  );
}

export function ResponseStatusBadge({ status }: { status: ResponseStatus }) {
  const m = responseStatusMeta[status];
  return (
    <ToneBadge tone={m.tone} dot>
      {m.label}
    </ToneBadge>
  );
}

export function VerdictBadge({ verdict }: { verdict: QAVerdict | null | undefined }) {
  if (!verdict) return null;
  const m = verdictMeta[verdict];
  return <ToneBadge tone={m.tone}>{m.label}</ToneBadge>;
}
