"use client";

import {
  ArrowLeft,
  FileSearch,
  Mail,
  MessageSquare,
  Phone,
  Play,
  RotateCw,
  Sparkles,
  Trash2,
  Workflow,
  Globe,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import {
  PriorityBadge,
  RunStatusBadge,
  SentimentBadge,
  TicketStatusBadge,
  ToneBadge,
} from "@/components/shared/badges";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { IconButton } from "@/components/shared/icon-button";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError, errorMessage } from "@/lib/api/client";
import {
  isRunActive,
  useDeleteTicket,
  useRun,
  useTicket,
  useTicketResponses,
  useTicketRuns,
  useTriggerRun,
} from "@/lib/api/hooks";
import type { Run, Ticket, TicketChannel } from "@/lib/api/types";
import { formatCost, formatDuration, formatNumber, initials, shortId } from "@/lib/format";
import { categoryLabel, channelLabel, urgencyMeta } from "@/lib/labels";
import { cn } from "@/lib/utils";

import { AgentTimeline } from "./agent-timeline";
import { ResponsePanel } from "./response-panel";

const channelIcon: Record<TicketChannel, typeof Mail> = {
  email: Mail,
  chat: MessageSquare,
  web: Globe,
  phone: Phone,
};

export function TicketDetail({ id }: { id: string }) {
  const ticket = useTicket(id);
  const runs = useTicketRuns(id);
  const [selectedRunId, setSelectedRunId] = useState<string>();
  const runId = selectedRunId ?? runs.data?.[0]?.id;
  const run = useRun(runId, id);
  const responses = useTicketResponses(id);

  if (ticket.isError) {
    const notFound = ticket.error instanceof ApiError && ticket.error.status === 404;
    return notFound ? (
      <EmptyState
        icon={FileSearch}
        title="Ticket not found"
        description="It may have been deleted."
        action={
          <Link href="/tickets" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Back to tickets
          </Link>
        }
      />
    ) : (
      <ErrorState error={ticket.error} onRetry={() => ticket.refetch()} />
    );
  }

  if (!ticket.data) return <DetailSkeleton />;

  const t = ticket.data;
  const active = isRunActive(run.data?.status) || t.status === "processing";

  return (
    <div className="space-y-6">
      <TicketHeader ticket={t} hasRuns={!!runs.data?.length} active={active} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <CustomerMessage ticket={t} />
          {responses.data?.length ? (
            <ResponsePanel responses={responses.data} />
          ) : active ? (
            <Card>
              <CardContent className="flex items-center gap-3 py-6">
                <Spinner className="text-indigo-300" />
                <div>
                  <p className="text-sm font-medium">Agents are drafting a reply…</p>
                  <p className="text-muted-foreground text-xs">Follow each step in the pipeline panel.</p>
                </div>
              </CardContent>
            </Card>
          ) : responses.isPending ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No AI draft yet"
              description="Run the pipeline to classify this ticket and draft a reply."
            />
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Workflow className="size-4 text-indigo-300" />
                Agent pipeline
              </CardTitle>
              {run.data && (
                <CardDescription className="tabular text-xs">
                  {isRunActive(run.data.status) ? "In progress" : formatDuration(run.data.duration_ms)} ·{" "}
                  {formatNumber(run.data.total_input_tokens + run.data.total_output_tokens)} tokens
                  {run.data.total_cost_usd !== null && <> · {formatCost(run.data.total_cost_usd)}</>}
                </CardDescription>
              )}
              {run.data && (
                <CardAction>
                  <RunStatusBadge status={run.data.status} />
                </CardAction>
              )}
            </CardHeader>
            <CardContent>
              {run.data ? (
                <>
                  <AgentTimeline run={run.data} />
                  {run.data.error && (
                    <p className="mt-3 rounded-md bg-red-500/10 px-2 py-1.5 font-mono text-[11px] text-red-300 ring-1 ring-red-400/20">
                      {run.data.error}
                    </p>
                  )}
                </>
              ) : runs.isPending || (runId && run.isPending) ? (
                <Skeleton className="h-48 w-full" />
              ) : (
                <p className="text-muted-foreground py-4 text-center text-sm">The pipeline hasn&apos;t run yet.</p>
              )}
            </CardContent>
          </Card>

          {runs.data && runs.data.length > 1 && (
            <RunHistory runs={runs.data} selectedId={runId} onSelect={setSelectedRunId} />
          )}
        </div>
      </div>
    </div>
  );
}

function TicketHeader({ ticket: t, hasRuns, active }: { ticket: Ticket; hasRuns: boolean; active: boolean }) {
  const router = useRouter();
  const trigger = useTriggerRun(t.id);
  const remove = useDeleteTicket();
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function runPipeline() {
    try {
      await trigger.mutateAsync();
      toast.success("Pipeline started", { description: "Agents are working on this ticket." });
    } catch (error) {
      toast.error("Couldn't start pipeline", { description: errorMessage(error) });
    }
  }

  async function deleteTicket() {
    try {
      await remove.mutateAsync(t.id);
      toast.success("Ticket deleted");
      router.push("/tickets");
    } catch (error) {
      toast.error("Couldn't delete ticket", { description: errorMessage(error) });
      setConfirmDelete(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <div className="text-muted-foreground flex items-center gap-1 text-xs">
            <Link href="/tickets" className="hover:text-foreground inline-flex items-center gap-1">
              <ArrowLeft className="size-3" /> Tickets
            </Link>
            <span aria-hidden>/</span>
            <span className="font-mono">#{shortId(t.id)}</span>
            <CopyButton value={t.id} label="Copy ticket ID" />
          </div>
        }
        title={t.subject}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            <TicketStatusBadge status={t.status} />
            {t.priority && <PriorityBadge priority={t.priority} />}
            {t.category && <ToneBadge tone="neutral">{categoryLabel[t.category]}</ToneBadge>}
            <SentimentBadge sentiment={t.sentiment} />
            {t.urgency && <ToneBadge tone="neutral">Urgency: {urgencyMeta[t.urgency].label}</ToneBadge>}
          </span>
        }
        actions={
          <>
            <IconButton
              icon={Trash2}
              label={active ? "Can't delete while the pipeline is running" : "Delete ticket"}
              variant="ghost"
              size="icon-sm"
              disabled={active}
              className="text-muted-foreground hover:text-red-300"
              onClick={() => setConfirmDelete(true)}
            />
            <Button size="sm" onClick={runPipeline} disabled={active || trigger.isPending}>
              {active || trigger.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : hasRuns ? (
                <RotateCw data-icon="inline-start" />
              ) : (
                <Play data-icon="inline-start" />
              )}
              {active ? "Running…" : hasRuns ? "Re-run pipeline" : "Run pipeline"}
            </Button>
          </>
        }
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        icon={Trash2}
        destructive
        title="Delete this ticket?"
        description="The ticket, its pipeline runs and all AI drafts will be permanently deleted."
        confirmLabel="Delete ticket"
        pending={remove.isPending}
        onConfirm={deleteTicket}
      />
    </>
  );
}

function CustomerMessage({ ticket: t }: { ticket: Ticket }) {
  const ChannelIcon = channelIcon[t.channel];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/20">
          {initials(t.customer_name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{t.customer_name}</div>
          <div className="text-muted-foreground flex items-center gap-1 truncate text-xs">
            {t.customer_email}
            <CopyButton value={t.customer_email} label="Copy email" />
          </div>
        </div>
        <div className="text-muted-foreground flex flex-col items-end gap-0.5 text-xs">
          <span className="flex items-center gap-1">
            <ChannelIcon className="size-3.5" />
            {channelLabel[t.channel]}
          </span>
          <RelativeTime value={t.created_at} />
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{t.body}</p>
      </CardContent>
    </Card>
  );
}

function RunHistory({
  runs,
  selectedId,
  onSelect,
}: {
  runs: Run[];
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">Run history</CardTitle>
      </CardHeader>
      <CardContent className="space-y-0.5 px-1.5">
        {runs.map((r, i) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onSelect(r.id)}
            aria-pressed={r.id === selectedId}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/[0.04]",
              r.id === selectedId && "bg-white/[0.06]",
            )}
          >
            <span className="text-muted-foreground font-mono">#{runs.length - i}</span>
            <RunStatusBadge status={r.status} />
            <span className="text-muted-foreground tabular ml-auto">{formatDuration(r.duration_ms)}</span>
            <RelativeTime value={r.created_at} className="w-20 text-right" />
          </button>
        ))}
      </CardContent>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-7 w-96 max-w-full" />
        <Skeleton className="h-5 w-64" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    </div>
  );
}
