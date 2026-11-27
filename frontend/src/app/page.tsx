"use client";

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Inbox,
  Plus,
  Timer,
} from "lucide-react";
import Link from "next/link";

import { PriorityBadge, ToneBadge, TicketStatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAgentExecutions,
  useAgentStats,
  useMetricsOverview,
  useTickets,
} from "@/lib/api/hooks";
import type { MetricsOverview, TicketStatus } from "@/lib/api/types";
import { config } from "@/lib/config";
import {
  formatCost,
  formatDuration,
  formatNumber,
  formatPercent,
} from "@/lib/format";
import { agentMeta, agentOrder, executionStatusMeta, ticketStatusMeta, toneClasses } from "@/lib/labels";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const metrics = useMetricsOverview();
  const m = metrics.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Live overview of support volume, AI pipeline activity and the review queue."
        actions={
          <Link href="/tickets/new" className={buttonVariants({ size: "sm" })}>
            <Plus data-icon="inline-start" />
            New ticket
          </Link>
        }
      />

      {metrics.isError ? (
        <ErrorState error={metrics.error} onRetry={() => metrics.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total tickets" icon={Inbox} tone="info" loading={!m} value={formatNumber(m?.total_tickets)} />
          <StatCard
            label="Ready for review"
            icon={ClipboardCheck}
            tone="warning"
            loading={!m}
            value={formatNumber(m?.pending_approval)}
            hint={
              <Link href="/approvals" className="hover:text-foreground inline-flex items-center gap-0.5">
                Review queue <ArrowUpRight className="size-3" />
              </Link>
            }
          />
          <StatCard
            label="Escalated"
            icon={AlertTriangle}
            tone="orange"
            loading={!m}
            value={formatNumber(m?.escalated)}
            hint="Needs a human decision"
          />
          <StatCard
            label="Approval rate"
            icon={CheckCircle2}
            tone="success"
            loading={!m}
            value={formatPercent(m?.approval_rate)}
            hint={m ? `${formatNumber(m.responses_reviewed)} drafts reviewed` : undefined}
          />
          <StatCard
            label="Avg pipeline time"
            icon={Timer}
            tone="brand"
            loading={!m}
            value={formatDuration(m?.avg_run_latency_ms)}
            hint={m ? `${formatNumber(m.runs_total)} runs · ${formatNumber(m.runs_failed)} failed` : undefined}
          />
          <StatCard
            label="Tokens used"
            icon={Coins}
            tone="neutral"
            loading={!m}
            value={m ? formatNumber(m.total_input_tokens + m.total_output_tokens, { compact: true }) : "—"}
            hint={m ? (m.total_cost_usd === null ? "Cost: add prices in pricing.yaml" : `Cost ${formatCost(m.total_cost_usd)}`) : undefined}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Tickets by status</CardTitle>
            <CardDescription>Where every ticket currently sits in the workflow</CardDescription>
          </CardHeader>
          <CardContent>{m ? <StatusBreakdown metrics={m} /> : <Skeleton className="h-24 w-full" />}</CardContent>
        </Card>
        <AgentPerformance />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentTickets />
        <RecentActivity />
      </div>
    </div>
  );
}

function StatusBreakdown({ metrics }: { metrics: MetricsOverview }) {
  const entries = Object.entries(metrics.tickets_by_status) as [TicketStatus, number][];
  const total = metrics.total_tickets;

  if (total === 0) {
    return <p className="text-muted-foreground py-6 text-center text-sm">No tickets yet.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/5" role="img" aria-label="Tickets by status">
        {entries
          .filter(([, count]) => count > 0)
          .map(([status, count]) => (
            <div
              key={status}
              className={cn("h-full first:rounded-l-full last:rounded-r-full", toneClasses[ticketStatusMeta[status].tone].dot)}
              style={{ width: `${(count / total) * 100}%` }}
            />
          ))}
      </div>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-2.5 xl:grid-cols-3">
        {entries.map(([status, count]) => (
          <Link
            key={status}
            href={`/tickets?status=${status}`}
            className="group flex items-center justify-between gap-2 rounded-md text-sm"
          >
            <dt className="text-muted-foreground group-hover:text-foreground flex items-center gap-2 whitespace-nowrap transition-colors">
              <span className={cn("size-2 rounded-full", toneClasses[ticketStatusMeta[status].tone].dot)} />
              {ticketStatusMeta[status].label}
            </dt>
            <dd className="tabular font-medium">{count}</dd>
          </Link>
        ))}
      </dl>
    </div>
  );
}

function AgentPerformance() {
  const stats = useAgentStats();
  const byAgent = new Map(stats.data?.map((s) => [s.agent_name, s]));

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Agent performance</CardTitle>
        <CardDescription>Average per execution</CardDescription>
        <CardAction>
          <Link href="/agents" className={buttonVariants({ variant: "ghost", size: "xs" })}>
            Details <ArrowUpRight data-icon="inline-end" />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-1">
        {agentOrder.map((name) => {
          const meta = agentMeta[name];
          const s = byAgent.get(name);
          return (
            <div key={name} className="flex items-center gap-3 rounded-md py-1.5 text-sm">
              <span className="flex size-7 items-center justify-center rounded-md bg-white/5 ring-1 ring-white/10">
                <meta.icon className="size-3.5 text-indigo-300" />
              </span>
              <span className="flex-1 truncate">{meta.label}</span>
              {stats.isPending ? (
                <Skeleton className="h-4 w-24" />
              ) : (
                <span className="text-muted-foreground tabular flex items-center gap-3 text-xs">
                  <span title="Average latency">{formatDuration(s?.avg_latency_ms)}</span>
                  <span className="w-16 text-right" title="Average tokens (in + out)">
                    {s ? formatNumber((s.avg_input_tokens ?? 0) + (s.avg_output_tokens ?? 0)) : "—"} tok
                  </span>
                  {s && s.failures > 0 && <ToneBadge tone="danger">{s.failures} failed</ToneBadge>}
                </span>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function RecentTickets() {
  const tickets = useTickets({ limit: config.recentActivityLimit, offset: 0 });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent tickets</CardTitle>
        <CardAction>
          <Link href="/tickets" className={buttonVariants({ variant: "ghost", size: "xs" })}>
            View all <ArrowUpRight data-icon="inline-end" />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2">
        {tickets.isPending ? (
          <ListSkeleton />
        ) : tickets.data?.items.length ? (
          <ul>
            {tickets.data.items.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/tickets/${t.id}`}
                  className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-white/[0.03]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.subject}</div>
                    <div className="text-muted-foreground truncate text-xs">{t.customer_name}</div>
                  </div>
                  <PriorityBadge priority={t.priority} />
                  <TicketStatusBadge status={t.status} />
                  <RelativeTime value={t.created_at} className="hidden w-20 text-right text-xs sm:block" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Inbox} title="No tickets yet" description="New tickets will show up here." />
        )}
      </CardContent>
    </Card>
  );
}

function RecentActivity() {
  const executions = useAgentExecutions(undefined, config.recentActivityLimit, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agent activity</CardTitle>
        <CardDescription>Latest steps across all pipeline runs</CardDescription>
      </CardHeader>
      <CardContent className="px-2">
        {executions.isPending ? (
          <ListSkeleton />
        ) : executions.data?.items.length ? (
          <ul>
            {executions.data.items.map((e) => {
              const meta = agentMeta[e.agent_name];
              const status = executionStatusMeta[e.status];
              return (
                <li key={e.id} className="flex items-center gap-3 rounded-md px-2 py-2">
                  <span className="relative flex size-7 items-center justify-center rounded-md bg-white/5 ring-1 ring-white/10">
                    <meta.icon className="size-3.5 text-zinc-300" />
                    <span
                      className={cn(
                        "ring-card absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2",
                        toneClasses[status.tone].dot,
                      )}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{meta.label}</div>
                    <div className="text-muted-foreground truncate font-mono text-[11px]">{e.model}</div>
                  </div>
                  <span className="text-muted-foreground tabular text-xs">{formatDuration(e.latency_ms)}</span>
                  <RelativeTime value={e.created_at} className="w-20 text-right text-xs" />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={Activity} title="No agent activity yet" description="Run the pipeline on a ticket to see agents at work." />
        )}
      </CardContent>
    </Card>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2 px-2">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}
