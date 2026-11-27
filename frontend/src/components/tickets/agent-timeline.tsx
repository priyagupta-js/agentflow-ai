"use client";

import { Check, ChevronRight, Circle, X } from "lucide-react";

import { ExecutionStatusBadge, PriorityBadge, SentimentBadge, ToneBadge, VerdictBadge } from "@/components/shared/badges";
import { JsonBlock } from "@/components/shared/json-block";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import type { AgentExecution, AgentName, Priority, QAVerdict, RunDetail, Sentiment, TicketCategory } from "@/lib/api/types";
import { formatCost, formatDuration, formatNumber } from "@/lib/format";
import { agentMeta, agentOrder, categoryLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";

type StepState = "pending" | "running" | "succeeded" | "failed";

function stepState(execution: AgentExecution | undefined, runActive: boolean): StepState {
  if (!execution) return runActive ? "pending" : "pending";
  return execution.status;
}

/** Vertical pipeline timeline. Steps not reached yet render as pending placeholders. */
export function AgentTimeline({ run }: { run: RunDetail }) {
  const latest = new Map<AgentName, AgentExecution>();
  for (const e of run.executions) latest.set(e.agent_name, e); // ordered by step; last attempt wins
  const runActive = run.status === "queued" || run.status === "running";

  return (
    <ol className="relative">
      {agentOrder.map((agent, index) => {
        const execution = latest.get(agent);
        const state = stepState(execution, runActive);
        const meta = agentMeta[agent];
        const isLast = index === agentOrder.length - 1;

        return (
          <li key={agent} className="relative flex gap-3 pb-4 last:pb-0">
            {!isLast && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-7 bottom-0 left-[13px] w-px",
                  state === "succeeded" ? "bg-emerald-500/40" : "bg-white/10",
                )}
              />
            )}
            <StepIcon state={state} />
            <div className="min-w-0 flex-1 pt-0.5">
              <Collapsible disabled={!execution}>
                <CollapsibleTrigger
                  className="group flex w-full items-start gap-2 text-left disabled:cursor-default"
                  aria-label={`${meta.label} details`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <meta.icon className="text-muted-foreground size-3.5" />
                      <span className={cn("text-sm font-medium", state === "pending" && "text-muted-foreground")}>
                        {meta.label}
                      </span>
                      {execution && execution.attempt > 1 && (
                        <ToneBadge tone="warning">Attempt {execution.attempt}</ToneBadge>
                      )}
                    </div>
                    {execution ? (
                      <div className="text-muted-foreground tabular mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px]">
                        <span>{state === "running" ? "Working…" : formatDuration(execution.latency_ms)}</span>
                        {state !== "running" && (
                          <>
                            <span aria-hidden>·</span>
                            <span title="Input → output tokens">
                              {formatNumber(execution.input_tokens)} → {formatNumber(execution.output_tokens)} tok
                            </span>
                            {execution.cost_usd !== null && (
                              <>
                                <span aria-hidden>·</span>
                                <span>{formatCost(execution.cost_usd)}</span>
                              </>
                            )}
                          </>
                        )}
                        <span aria-hidden>·</span>
                        <span className="font-mono">{execution.model}</span>
                      </div>
                    ) : (
                      <p className="text-muted-foreground mt-0.5 text-[11px]">{meta.description}</p>
                    )}
                  </div>
                  {execution && (
                    <ChevronRight className="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform group-data-[panel-open]:rotate-90" />
                  )}
                </CollapsibleTrigger>

                {execution && state === "succeeded" && <StepSummary execution={execution} />}
                {execution?.error && (
                  <p className="mt-2 rounded-md bg-red-500/10 px-2 py-1.5 font-mono text-[11px] text-red-300 ring-1 ring-red-400/20">
                    {execution.error}
                  </p>
                )}

                {execution && (
                  <CollapsibleContent className="mt-3 space-y-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <ExecutionStatusBadge status={execution.status} />
                      <span className="text-muted-foreground">
                        Prompt <span className="font-mono">{execution.prompt_version}</span>
                      </span>
                    </div>
                    <JsonBlock label="Input" value={execution.input_json} />
                    <JsonBlock label="Output" value={execution.output_json} />
                  </CollapsibleContent>
                )}
              </Collapsible>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StepIcon({ state }: { state: StepState }) {
  const base = "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full ring-1";
  switch (state) {
    case "succeeded":
      return (
        <span className={cn(base, "bg-emerald-500/15 text-emerald-400 ring-emerald-400/30")}>
          <Check className="size-3.5" strokeWidth={2.5} />
        </span>
      );
    case "failed":
      return (
        <span className={cn(base, "bg-red-500/15 text-red-400 ring-red-400/30")}>
          <X className="size-3.5" strokeWidth={2.5} />
        </span>
      );
    case "running":
      return (
        <span className={cn(base, "bg-indigo-500/15 text-indigo-300 ring-indigo-400/40")}>
          <Spinner className="size-3.5" />
        </span>
      );
    default:
      return (
        <span className={cn(base, "bg-background text-zinc-600 ring-white/10")}>
          <Circle className="size-2.5" />
        </span>
      );
  }
}

/** One-line, human-readable result of each agent (the JSON is one click away). */
function StepSummary({ execution }: { execution: AgentExecution }) {
  const out = (execution.output_json ?? {}) as Record<string, unknown>;

  switch (execution.agent_name) {
    case "classifier":
      return (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {typeof out.category === "string" && (
            <ToneBadge tone="neutral">{categoryLabel[out.category as TicketCategory] ?? out.category}</ToneBadge>
          )}
          <PriorityBadge priority={out.priority as Priority} />
          <SentimentBadge sentiment={out.sentiment as Sentiment} />
        </div>
      );
    case "retriever": {
      const articles = (out.articles as { id: number; title: string }[] | undefined) ?? [];
      return (
        <p className="text-muted-foreground mt-1.5 text-xs">
          {articles.length === 0
            ? "No matching articles"
            : `${articles.length} article${articles.length > 1 ? "s" : ""}: ${articles
                .slice(0, 2)
                .map((a) => a.title)
                .join(", ")}${articles.length > 2 ? "…" : ""}`}
        </p>
      );
    }
    case "resolver":
      return (
        <p className="text-muted-foreground mt-1.5 text-xs">
          Draft written · confidence{" "}
          <span className="text-foreground tabular">{Math.round(Number(out.confidence ?? 0) * 100)}%</span>
        </p>
      );
    case "reviewer":
      return (
        <div className="mt-2">
          <VerdictBadge verdict={out.verdict as QAVerdict} />
        </div>
      );
    default:
      return null;
  }
}
