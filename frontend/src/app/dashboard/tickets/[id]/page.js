"use client";

import { ArrowLeft, Bot, Ban, CircleCheck, History, Mail, SearchX, User } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { ReplyPanel } from "@/components/dashboard/reply-panel";
import {
  CategoryBadge,
  PriorityBadge,
  ReplyStatusBadge,
  SentimentBadge,
  TicketStatusBadge,
} from "@/components/shared/badges";
import { CopyButton } from "@/components/shared/copy-button";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { getTicket } from "@/lib/api";
import { formatDate, initials, shortId } from "@/lib/format";

const BackLink = () => (
  <Link href="/dashboard/tickets" className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs">
    <ArrowLeft className="size-3.5" />
    Tickets
  </Link>
);

function DetailRow({ label, children }) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-3 text-sm">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="min-w-0 truncate text-right">{children}</dd>
    </div>
  );
}

/** Earlier (sent / rejected) replies, newest first. */
function ReplyHistory({ replies }) {
  const done = replies.filter((r) => r.status !== "draft");
  if (!done.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="text-muted-foreground size-4" />
          History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="relative space-y-5 border-l border-white/10 pl-5">
          {done.map((r) => (
            <li key={r.id} className="relative">
              <span className="bg-card absolute top-0.5 -left-[27px] flex size-3.5 items-center justify-center rounded-full ring-1 ring-white/15">
                {r.status === "sent" ? (
                  <CircleCheck className="size-3.5 text-emerald-400" />
                ) : (
                  <Ban className="size-3 text-red-400" />
                )}
              </span>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <ReplyStatusBadge status={r.status} />
                <span className="text-muted-foreground">
                  by <span className="text-foreground">{r.reviewed_by ?? "—"}</span>
                </span>
                <span className="text-muted-foreground">·</span>
                <RelativeTime value={r.sent_at ?? r.updated_at} />
              </div>
              {r.review_note && (
                <p className="mt-2 rounded-md bg-red-500/5 px-3 py-2 text-xs text-red-200/90 ring-1 ring-red-400/15 ring-inset">
                  <span className="font-medium">Reason:</span> {r.review_note}
                </p>
              )}
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap">{r.body}</p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function LoadingView() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-7 w-2/3" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const { data: ticket, error, loading, refetch } = useApi(() => getTicket(id), [id]);

  if (loading) return <LoadingView />;
  if (error?.status === 404) {
    return (
      <div className="space-y-6">
        <BackLink />
        <EmptyState
          icon={SearchX}
          title="Ticket not found"
          description="It may have been removed, or the link is wrong."
          action={
            <Button variant="outline" size="sm" render={<Link href="/dashboard/tickets" />} nativeButton={false}>
              Back to tickets
            </Button>
          }
        />
      </div>
    );
  }
  if (error && !ticket) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={<BackLink />}
        title={ticket.subject}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <TicketStatusBadge status={ticket.status} />
            <span className="inline-flex items-center gap-0.5 font-mono text-xs">
              #{shortId(ticket.id)}
              <CopyButton value={ticket.id} label="Copy ticket ID" />
            </span>
            <span>·</span>
            <span className="text-xs">opened</span>
            <RelativeTime value={ticket.created_at} className="text-xs" />
          </span>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        {/* Conversation */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-xs font-semibold ring-1 ring-white/10">
                  {initials(ticket.customer_name)}
                </span>
                <div className="min-w-0">
                  <CardTitle className="truncate">{ticket.customer_name}</CardTitle>
                  <CardDescription className="truncate">{formatDate(ticket.created_at)}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{ticket.message}</p>
            </CardContent>
          </Card>

          <ReplyPanel ticket={ticket} onChanged={refetch} />
          <ReplyHistory replies={ticket.replies} />
        </div>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-6 lg:sticky lg:top-6">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5">
                <DetailRow label="Customer">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="text-muted-foreground size-3.5" />
                    {ticket.customer_name}
                  </span>
                </DetailRow>
                <DetailRow label="Email">
                  <a
                    href={`mailto:${ticket.customer_email}`}
                    className="inline-flex max-w-full items-center gap-1.5 hover:underline"
                    title={ticket.customer_email}
                  >
                    <Mail className="text-muted-foreground size-3.5 shrink-0" />
                    <span className="truncate">{ticket.customer_email}</span>
                  </a>
                </DetailRow>
                <Separator className="my-1" />
                <DetailRow label="Category">
                  <CategoryBadge value={ticket.category} />
                </DetailRow>
                <DetailRow label="Priority">
                  <PriorityBadge value={ticket.priority} />
                </DetailRow>
                <DetailRow label="Sentiment">
                  {ticket.sentiment ? <SentimentBadge value={ticket.sentiment} /> : <span className="text-muted-foreground text-xs">—</span>}
                </DetailRow>
                <Separator className="my-1" />
                <DetailRow label="Updated">
                  <RelativeTime value={ticket.updated_at} />
                </DetailRow>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="size-4 text-indigo-400" />
                AI pipeline
              </CardTitle>
              <CardDescription>Classifier → Retriever → Resolver → Reviewer</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground rounded-lg border border-dashed border-white/10 p-3 text-xs leading-relaxed">
                Agent steps, sources and confidence will appear here once the pipeline is built in Phase 5.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
