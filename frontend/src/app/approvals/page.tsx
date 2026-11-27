"use client";

import { ArrowUpRight, Check, ClipboardCheck, PartyPopper, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { PriorityBadge, ResponseStatusBadge, VerdictBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { RejectDialog } from "@/components/tickets/reject-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useReviewer } from "@/hooks/use-reviewer";
import { errorMessage } from "@/lib/api/client";
import { useApproveResponse, useRejectResponse, useResponses, useTicket } from "@/lib/api/hooks";
import type { AIResponse, ResponseStatus } from "@/lib/api/types";
import { config } from "@/lib/config";

const TABS: { value: ResponseStatus; label: string }[] = [
  { value: "pending_approval", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export default function ApprovalsPage() {
  const [status, setStatus] = useState<ResponseStatus>("pending_approval");
  const [offset, setOffset] = useState(0);
  const responses = useResponses(status, config.defaultPageSize, offset);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals"
        description="Every AI-drafted reply is reviewed by a person before it reaches a customer."
      />

      <Tabs
        value={status}
        onValueChange={(v) => {
          setStatus(v as ResponseStatus);
          setOffset(0);
        }}
      >
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
              {t.value === status && responses.data && (
                <span className="text-muted-foreground tabular ml-1 text-xs">{responses.data.total}</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {responses.isError ? (
        <ErrorState error={responses.error} onRetry={() => responses.refetch()} />
      ) : responses.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : responses.data.items.length === 0 ? (
        status === "pending_approval" ? (
          <EmptyState icon={PartyPopper} title="All caught up" description="No drafts are waiting for review." />
        ) : (
          <EmptyState icon={ClipboardCheck} title={`No ${status} drafts yet`} />
        )
      ) : (
        <ul className="space-y-3">
          {responses.data.items.map((r) => (
            <ApprovalCard key={r.id} response={r} />
          ))}
        </ul>
      )}

      {responses.data && (
        <PaginationBar
          noun="drafts"
          total={responses.data.total}
          limit={responses.data.limit}
          offset={responses.data.offset}
          onOffsetChange={setOffset}
        />
      )}
    </div>
  );
}

function ApprovalCard({ response: r }: { response: AIResponse }) {
  const ticket = useTicket(r.ticket_id);
  const { name: reviewer } = useReviewer();
  const approve = useApproveResponse();
  const reject = useRejectResponse();
  const [rejectOpen, setRejectOpen] = useState(false);
  const pending = r.status === "pending_approval";
  // Compact preview: collapse blank lines so the clamp shows actual content.
  const body = (r.final_body ?? r.draft_body).replace(/\n\s*\n+/g, "\n");

  async function onApprove() {
    try {
      await approve.mutateAsync({ id: r.id, body: { reviewed_by: reviewer } });
      toast.success("Reply approved", { description: ticket.data?.subject });
    } catch (error) {
      toast.error("Couldn't approve", { description: errorMessage(error) });
    }
  }

  async function onReject(note: string) {
    try {
      await reject.mutateAsync({ id: r.id, body: { reviewed_by: reviewer, review_note: note } });
      setRejectOpen(false);
      toast.success("Draft rejected");
    } catch (error) {
      toast.error("Couldn't reject", { description: errorMessage(error) });
    }
  }

  return (
    <li className="bg-card group rounded-xl p-4 ring-1 ring-white/[0.06] transition-colors hover:ring-white/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {ticket.data ? (
            <Link href={`/tickets/${r.ticket_id}`} className="block truncate text-sm font-medium hover:underline">
              {ticket.data.subject}
            </Link>
          ) : (
            <Skeleton className="h-4 w-64" />
          )}
          <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            {ticket.data && <span>{ticket.data.customer_name}</span>}
            <span aria-hidden>·</span>
            <RelativeTime value={r.created_at} />
            {ticket.data?.priority && <PriorityBadge priority={ticket.data.priority} />}
            <VerdictBadge verdict={r.qa_verdict} />
            {r.confidence !== null && (
              <span className="tabular">{Math.round(r.confidence * 100)}% confidence</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!pending && <ResponseStatusBadge status={r.status} />}
          <Link
            href={`/tickets/${r.ticket_id}`}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            aria-label="Open ticket"
          >
            Open
            <ArrowUpRight data-icon="inline-end" />
          </Link>
          {pending && (
            <>
              <Button variant="outline" size="sm" onClick={() => setRejectOpen(true)} disabled={approve.isPending}>
                <X data-icon="inline-start" />
                Reject
              </Button>
              <Button size="sm" onClick={onApprove} disabled={approve.isPending || reject.isPending}>
                {approve.isPending ? <Spinner data-icon="inline-start" /> : <Check data-icon="inline-start" />}
                Approve
              </Button>
            </>
          )}
        </div>
      </div>
      <p className="text-muted-foreground mt-3 line-clamp-3 rounded-lg bg-white/[0.02] p-3 text-sm leading-relaxed whitespace-pre-wrap ring-1 ring-white/5">
        {body}
      </p>
      {!pending && r.reviewed_by && (
        <p className="text-muted-foreground mt-2 text-xs">
          Reviewed by <span className="text-foreground">{r.reviewed_by}</span>
          {r.review_note && <> · “{r.review_note}”</>}
        </p>
      )}
      <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} pending={reject.isPending} onReject={onReject} />
    </li>
  );
}
