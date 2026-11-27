"use client";

import { Activity, Maximize2 } from "lucide-react";
import { useState } from "react";

import { ExecutionStatusBadge, ToneBadge } from "@/components/shared/badges";
import { IconButton } from "@/components/shared/icon-button";
import { JsonBlock } from "@/components/shared/json-block";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { RelativeTime } from "@/components/shared/relative-time";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgentExecutions, useAgentStats } from "@/lib/api/hooks";
import type { AgentExecution, AgentName } from "@/lib/api/types";
import { config } from "@/lib/config";
import { formatCost, formatDuration, formatNumber, formatPercent, shortId } from "@/lib/format";
import { agentMeta, agentOrder } from "@/lib/labels";

const ALL = "all";

export default function AgentsPage() {
  const stats = useAgentStats();
  const [agent, setAgent] = useState<AgentName>();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<AgentExecution>();
  const executions = useAgentExecutions(agent, config.defaultPageSize, offset);
  const byAgent = new Map(stats.data?.map((s) => [s.agent_name, s]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agents"
        description="The four specialized agents in the pipeline, how they perform, and every call they made."
      />

      {stats.isError ? (
        <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {agentOrder.map((name, i) => {
            const meta = agentMeta[name];
            const s = byAgent.get(name);
            const failureRate = s && s.executions ? s.failures / s.executions : null;
            return (
              <div key={name} className="bg-card rounded-xl p-4 ring-1 ring-white/[0.06]">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 ring-1 ring-indigo-400/20">
                    <meta.icon className="size-4 text-indigo-300" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-muted-foreground text-[11px]">Step {i + 1}</div>
                    <div className="truncate text-sm font-medium">{meta.label}</div>
                  </div>
                </div>
                <p className="text-muted-foreground mt-2 text-xs">{meta.description}</p>
                {stats.isPending ? (
                  <Skeleton className="mt-4 h-16 w-full" />
                ) : (
                  <dl className="tabular mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <Metric label="Executions" value={formatNumber(s?.executions ?? 0)} />
                    <Metric label="Avg latency" value={formatDuration(s?.avg_latency_ms)} />
                    <Metric
                      label="Avg tokens"
                      value={s ? `${formatNumber(s.avg_input_tokens)} → ${formatNumber(s.avg_output_tokens)}` : "—"}
                    />
                    <Metric
                      label="Failure rate"
                      value={
                        failureRate === null ? (
                          "—"
                        ) : (
                          <span className={failureRate > 0 ? "text-red-300" : "text-emerald-300"}>
                            {formatPercent(failureRate)}
                          </span>
                        )
                      }
                    />
                  </dl>
                )}
              </div>
            );
          })}
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Execution log</h2>
          <Tabs
            value={agent ?? ALL}
            onValueChange={(v) => {
              setAgent(v === ALL ? undefined : (v as AgentName));
              setOffset(0);
            }}
          >
            <TabsList>
              <TabsTrigger value={ALL}>All</TabsTrigger>
              {agentOrder.map((name) => (
                <TabsTrigger key={name} value={name}>
                  {agentMeta[name].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {executions.isError ? (
          <ErrorState error={executions.error} onRetry={() => executions.refetch()} />
        ) : executions.data?.items.length === 0 ? (
          <EmptyState icon={Activity} title="No executions yet" description="Run the pipeline on a ticket to populate the log." />
        ) : (
          <div className="bg-card overflow-hidden rounded-xl ring-1 ring-white/[0.06]">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Agent</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Model</TableHead>
                  <TableHead className="text-right">Latency</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Tokens in → out</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Cost</TableHead>
                  <TableHead className="text-right">When</TableHead>
                  <TableHead className="w-10 pr-4">
                    <span className="sr-only">Details</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={executions.isPlaceholderData ? "opacity-60" : undefined}>
                {executions.isPending
                  ? Array.from({ length: 8 }, (_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={8} className="px-4">
                          <Skeleton className="h-6 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : executions.data?.items.map((e) => {
                      const meta = agentMeta[e.agent_name];
                      return (
                        <TableRow key={e.id} className="cursor-pointer" onClick={() => setSelected(e)}>
                          <TableCell className="pl-4">
                            <span className="flex items-center gap-2">
                              <meta.icon className="text-muted-foreground size-3.5" />
                              {meta.label}
                              {e.attempt > 1 && <ToneBadge tone="warning">#{e.attempt}</ToneBadge>}
                            </span>
                          </TableCell>
                          <TableCell>
                            <ExecutionStatusBadge status={e.status} />
                          </TableCell>
                          <TableCell className="text-muted-foreground hidden font-mono text-xs md:table-cell">
                            {e.model}
                          </TableCell>
                          <TableCell className="tabular text-right">{formatDuration(e.latency_ms)}</TableCell>
                          <TableCell className="text-muted-foreground tabular hidden text-right sm:table-cell">
                            {formatNumber(e.input_tokens)} → {formatNumber(e.output_tokens)}
                          </TableCell>
                          <TableCell className="text-muted-foreground tabular hidden text-right lg:table-cell">
                            {formatCost(e.cost_usd)}
                          </TableCell>
                          <TableCell className="text-right text-xs">
                            <RelativeTime value={e.created_at} />
                          </TableCell>
                          <TableCell className="pr-4">
                            <IconButton
                              icon={Maximize2}
                              label="View input & output"
                              size="icon-xs"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setSelected(e);
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
              </TableBody>
            </Table>
          </div>
        )}

        {executions.data && (
          <PaginationBar
            noun="executions"
            total={executions.data.total}
            limit={executions.data.limit}
            offset={executions.data.offset}
            onOffsetChange={setOffset}
          />
        )}
      </section>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(undefined)}>
        <DialogContent className="sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {agentMeta[selected.agent_name].label}
                  <ExecutionStatusBadge status={selected.status} />
                </DialogTitle>
                <DialogDescription className="tabular font-mono text-xs">
                  run {shortId(selected.run_id)} · {selected.model} · prompt {selected.prompt_version} ·{" "}
                  {formatDuration(selected.latency_ms)}
                </DialogDescription>
              </DialogHeader>
              <div className="max-h-[60vh] space-y-2 overflow-y-auto">
                {selected.error && (
                  <p className="rounded-md bg-red-500/10 px-2 py-1.5 font-mono text-xs text-red-300 ring-1 ring-red-400/20">
                    {selected.error}
                  </p>
                )}
                <JsonBlock label="Input" value={selected.input_json} />
                <JsonBlock label="Output" value={selected.output_json} />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
