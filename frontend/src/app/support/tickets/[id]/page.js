"use client";

import { ArrowLeft, Check, CircleCheck, Clock, Inbox, MessageSquareText, SearchX } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { getTicketStatus } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * What the customer sees. Internal states (processing, needs review, rejected…)
 * are hidden behind three simple steps: Received → In review → Replied.
 */
function customerStep(status) {
  if (status === "sent") return 2;
  if (status === "new") return 0;
  return 1;
}

const STEPS = [
  { label: "Received", icon: Inbox },
  { label: "In review", icon: Clock },
  { label: "Replied", icon: MessageSquareText },
];

function Progress({ step }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Request progress">
      {STEPS.map(({ label, icon: Icon }, i) => {
        const done = i < step || step === STEPS.length - 1;
        const current = i === step;
        return (
          <li key={label} className="space-y-2" aria-current={current ? "step" : undefined}>
            <div className={cn("h-1 rounded-full", i <= step ? "bg-indigo-500" : "bg-white/10")} />
            <div className={cn("flex items-center gap-1.5 text-xs", i <= step ? "text-foreground" : "text-muted-foreground")}>
              {done ? <Check className="size-3.5 text-indigo-400" /> : <Icon className="size-3.5" />}
              {label}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TicketStatus() {
  const { id } = useParams();
  const justCreated = useSearchParams().get("new") === "1";
  const { data: ticket, error, loading, refetch } = useApi(() => getTicketStatus(id), [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error?.status === 404) {
    return (
      <EmptyState
        icon={SearchX}
        title="Request not found"
        description="This link may be incomplete. Check the URL from your confirmation, or send a new request."
        action={
          <Button variant="outline" size="sm" render={<Link href="/support" />} nativeButton={false}>
            New request
          </Button>
        }
      />
    );
  }
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const step = customerStep(ticket.status);
  const link = typeof window === "undefined" ? "" : window.location.href.split("?")[0];

  return (
    <div className="space-y-6">
      <Link href="/support" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs">
        <ArrowLeft className="size-3.5" />
        New request
      </Link>

      {justCreated && (
        <div className="flex gap-3 rounded-xl bg-emerald-500/10 p-4 text-sm ring-1 ring-emerald-400/20 ring-inset">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
          <div className="min-w-0 space-y-1">
            <p className="font-medium text-emerald-200">We&apos;ve received your request</p>
            <p className="text-emerald-200/70">Save this link to check for our reply:</p>
            <div className="flex items-center gap-1 rounded-md bg-black/20 py-1 pr-1 pl-2">
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-emerald-100/90">{link}</code>
              <CopyButton value={link} label="Copy link" />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-1">
        <p className="text-muted-foreground text-xs">Submitted {formatDate(ticket.created_at)}</p>
        <h1 className="text-xl font-semibold tracking-tight break-words">{ticket.subject}</h1>
      </div>

      <Card>
        <CardContent>
          <Progress step={step} />
        </CardContent>
      </Card>

      {ticket.reply ? (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <span className="flex size-6 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-300">
                  <MessageSquareText className="size-3.5" />
                </span>
                Reply from support
              </div>
              {ticket.replied_at && (
                <time className="text-muted-foreground text-xs" dateTime={ticket.replied_at}>
                  {formatDate(ticket.replied_at)}
                </time>
              )}
            </div>
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{ticket.reply}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="text-muted-foreground flex items-center gap-3 rounded-xl border border-dashed border-white/10 p-5 text-sm">
          <Clock className="size-4 shrink-0" />
          Our team is looking at your request. The reply will appear here.
        </div>
      )}
    </div>
  );
}

// useSearchParams() needs a Suspense boundary in the App Router
export default function TicketStatusPage() {
  return (
    <Suspense>
      <TicketStatus />
    </Suspense>
  );
}
