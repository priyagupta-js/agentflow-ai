"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { config } from "@/lib/config";

import { api, unwrap } from "./client";
import type {
  AgentName,
  ApproveRequest,
  KBArticleCreate,
  KBArticleUpdate,
  Page,
  RejectRequest,
  ResponseStatus,
  RunStatus,
  Ticket,
  TicketCategory,
  TicketCreate,
  TicketStatus,
  TicketUpdate,
  Priority,
} from "./types";

const ACTIVE_RUN: RunStatus[] = ["queued", "running"];
export const isRunActive = (status?: RunStatus) => !!status && ACTIVE_RUN.includes(status);

export interface TicketFilters {
  status?: TicketStatus;
  priority?: Priority;
  category?: TicketCategory;
  q?: string;
  limit: number;
  offset: number;
}

/** Central query-key factory: one place to reason about cache invalidation. */
export const keys = {
  health: ["health"] as const,
  tickets: {
    all: ["tickets"] as const,
    list: (f: TicketFilters) => ["tickets", "list", f] as const,
    detail: (id: string) => ["tickets", "detail", id] as const,
    runs: (id: string) => ["tickets", id, "runs"] as const,
    responses: (id: string) => ["tickets", id, "responses"] as const,
  },
  runs: { detail: (id: string) => ["runs", id] as const },
  responses: {
    all: ["responses"] as const,
    list: (status: ResponseStatus | undefined, limit: number, offset: number) =>
      ["responses", "list", status, limit, offset] as const,
  },
  executions: (agent: AgentName | undefined, limit: number, offset: number) =>
    ["executions", agent, limit, offset] as const,
  kb: {
    all: ["kb"] as const,
    list: (category: TicketCategory | undefined, limit: number, offset: number) =>
      ["kb", "list", category, limit, offset] as const,
    search: (q: string, category?: TicketCategory) => ["kb", "search", q, category] as const,
    detail: (id: number) => ["kb", "detail", id] as const,
  },
  metrics: {
    all: ["metrics"] as const,
    overview: ["metrics", "overview"] as const,
    agents: ["metrics", "agents"] as const,
  },
};

// --- Health ----------------------------------------------------------------------------

export function useHealth() {
  return useQuery({
    queryKey: keys.health,
    queryFn: () => unwrap(api.GET("/api/v1/health")),
    refetchInterval: config.healthPollIntervalMs,
    retry: false,
  });
}

// --- Tickets ---------------------------------------------------------------------------

export function useTickets(filters: TicketFilters) {
  return useQuery({
    queryKey: keys.tickets.list(filters),
    queryFn: () =>
      unwrap(api.GET("/api/v1/tickets", { params: { query: filters } })) as Promise<Page<Ticket>>,
    placeholderData: keepPreviousData,
    // Keep the list fresh while any visible ticket is being processed.
    refetchInterval: (query) =>
      query.state.data?.items.some((t) => t.status === "processing")
        ? config.runPollIntervalMs
        : false,
  });
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: keys.tickets.detail(id),
    queryFn: () =>
      unwrap(api.GET("/api/v1/tickets/{ticket_id}", { params: { path: { ticket_id: id } } })),
  });
}

export function useCreateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TicketCreate) => unwrap(api.POST("/api/v1/tickets", { body })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.tickets.all });
      void qc.invalidateQueries({ queryKey: keys.metrics.all });
    },
  });
}

export function useUpdateTicket(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: TicketUpdate) =>
      unwrap(
        api.PATCH("/api/v1/tickets/{ticket_id}", { params: { path: { ticket_id: id } }, body }),
      ),
    onSuccess: (ticket) => {
      qc.setQueryData(keys.tickets.detail(id), ticket);
      void qc.invalidateQueries({ queryKey: keys.tickets.all });
    },
  });
}

export function useDeleteTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/v1/tickets/{ticket_id}", { params: { path: { ticket_id: id } } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.tickets.all });
      void qc.invalidateQueries({ queryKey: keys.responses.all });
      void qc.invalidateQueries({ queryKey: keys.metrics.all });
    },
  });
}

// --- Runs ------------------------------------------------------------------------------

export function useTicketRuns(ticketId: string) {
  return useQuery({
    queryKey: keys.tickets.runs(ticketId),
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/tickets/{ticket_id}/runs", {
          params: { path: { ticket_id: ticketId } },
        }),
      ),
  });
}

/**
 * Run detail. Polls while the run is queued/running; when it finishes, refreshes
 * everything the pipeline changed (ticket classification, drafts, metrics).
 */
export function useRun(runId: string | undefined, ticketId: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: keys.runs.detail(runId ?? "none"),
    queryFn: () =>
      unwrap(api.GET("/api/v1/runs/{run_id}", { params: { path: { run_id: runId! } } })),
    enabled: !!runId,
    refetchInterval: (q) => (isRunActive(q.state.data?.status) ? config.runPollIntervalMs : false),
  });

  const status = query.data?.status;
  const previous = useRef(status);
  useEffect(() => {
    if (isRunActive(previous.current) && status && !isRunActive(status)) {
      void qc.invalidateQueries({ queryKey: keys.tickets.all });
      void qc.invalidateQueries({ queryKey: keys.tickets.responses(ticketId) });
      void qc.invalidateQueries({ queryKey: keys.responses.all });
      void qc.invalidateQueries({ queryKey: keys.metrics.all });
    }
    previous.current = status;
  }, [status, qc, ticketId]);

  return query;
}

export function useTriggerRun(ticketId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/v1/tickets/{ticket_id}/runs", {
          params: { path: { ticket_id: ticketId } },
        }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.tickets.runs(ticketId) });
      void qc.invalidateQueries({ queryKey: keys.tickets.detail(ticketId) });
      void qc.invalidateQueries({ queryKey: keys.tickets.all });
    },
  });
}

export function useAgentExecutions(agent: AgentName | undefined, limit: number, offset: number) {
  return useQuery({
    queryKey: keys.executions(agent, limit, offset),
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/agent-executions", {
          params: { query: { agent_name: agent, limit, offset } },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: config.metricsRefreshIntervalMs,
  });
}

// --- Responses (human-in-the-loop) -----------------------------------------------------

export function useTicketResponses(ticketId: string) {
  return useQuery({
    queryKey: keys.tickets.responses(ticketId),
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/tickets/{ticket_id}/responses", {
          params: { path: { ticket_id: ticketId } },
        }),
      ),
  });
}

export function useResponses(status: ResponseStatus | undefined, limit: number, offset: number) {
  return useQuery({
    queryKey: keys.responses.list(status, limit, offset),
    queryFn: () =>
      unwrap(api.GET("/api/v1/responses", { params: { query: { status, limit, offset } } })),
    placeholderData: keepPreviousData,
  });
}

function useResponseMutationInvalidation() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: keys.responses.all });
    void qc.invalidateQueries({ queryKey: keys.tickets.all });
    void qc.invalidateQueries({ queryKey: keys.metrics.all });
  };
}

export function useEditResponse() {
  const invalidate = useResponseMutationInvalidation();
  return useMutation({
    mutationFn: ({ id, finalBody }: { id: string; finalBody: string }) =>
      unwrap(
        api.PATCH("/api/v1/responses/{response_id}", {
          params: { path: { response_id: id } },
          body: { final_body: finalBody },
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useApproveResponse() {
  const invalidate = useResponseMutationInvalidation();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApproveRequest }) =>
      unwrap(
        api.POST("/api/v1/responses/{response_id}/approve", {
          params: { path: { response_id: id } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

export function useRejectResponse() {
  const invalidate = useResponseMutationInvalidation();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RejectRequest }) =>
      unwrap(
        api.POST("/api/v1/responses/{response_id}/reject", {
          params: { path: { response_id: id } },
          body,
        }),
      ),
    onSuccess: invalidate,
  });
}

// --- Knowledge base --------------------------------------------------------------------

export function useKbArticles(category: TicketCategory | undefined, limit: number, offset: number) {
  return useQuery({
    queryKey: keys.kb.list(category, limit, offset),
    queryFn: () =>
      unwrap(api.GET("/api/v1/kb/articles", { params: { query: { category, limit, offset } } })),
    placeholderData: keepPreviousData,
  });
}

export function useKbArticle(id: number | undefined) {
  return useQuery({
    queryKey: keys.kb.detail(id ?? -1),
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/kb/articles/{article_id}", { params: { path: { article_id: id! } } }),
      ),
    enabled: id !== undefined,
  });
}

export function useKbSearch(q: string, category?: TicketCategory) {
  return useQuery({
    queryKey: keys.kb.search(q, category),
    queryFn: () => unwrap(api.GET("/api/v1/kb/search", { params: { query: { q, category } } })),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useSaveArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: KBArticleCreate | KBArticleUpdate }) =>
      id === undefined
        ? unwrap(api.POST("/api/v1/kb/articles", { body: body as KBArticleCreate }))
        : unwrap(
            api.PATCH("/api/v1/kb/articles/{article_id}", {
              params: { path: { article_id: id } },
              body,
            }),
          ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.kb.all }),
  });
}

export function useDeleteArticle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      unwrap(
        api.DELETE("/api/v1/kb/articles/{article_id}", { params: { path: { article_id: id } } }),
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.kb.all }),
  });
}

// --- Metrics ---------------------------------------------------------------------------

export function useMetricsOverview() {
  return useQuery({
    queryKey: keys.metrics.overview,
    queryFn: () => unwrap(api.GET("/api/v1/metrics/overview")),
    refetchInterval: config.metricsRefreshIntervalMs,
  });
}

export function useAgentStats() {
  return useQuery({
    queryKey: keys.metrics.agents,
    queryFn: () => unwrap(api.GET("/api/v1/metrics/agents")),
    refetchInterval: config.metricsRefreshIntervalMs,
  });
}
