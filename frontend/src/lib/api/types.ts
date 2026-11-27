/** Friendly aliases over the generated OpenAPI types (src/lib/api/schema.d.ts). */
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Ticket = Schemas["TicketRead"];
export type TicketCreate = Schemas["TicketCreate"];
export type TicketUpdate = Schemas["TicketUpdate"];
export type Run = Schemas["RunRead"];
export type RunDetail = Schemas["RunDetail"];
export type AgentExecution = Schemas["AgentExecutionRead"];
export type AIResponse = Schemas["AIResponseRead"];
export type ApproveRequest = Schemas["ApproveRequest"];
export type RejectRequest = Schemas["RejectRequest"];
export type KBArticle = Schemas["KBArticleRead"];
export type KBArticleCreate = Schemas["KBArticleCreate"];
export type KBArticleUpdate = Schemas["KBArticleUpdate"];
export type KBSearchHit = Schemas["KBSearchHit"];
export type MetricsOverview = Schemas["MetricsOverview"];
export type AgentStats = Schemas["AgentStats"];
export type Health = Schemas["HealthRead"];

export type TicketStatus = Ticket["status"];
export type TicketChannel = Ticket["channel"];
export type TicketCategory = NonNullable<Ticket["category"]>;
export type Priority = NonNullable<Ticket["priority"]>;
export type Urgency = NonNullable<Ticket["urgency"]>;
export type Sentiment = NonNullable<Ticket["sentiment"]>;
export type RunStatus = Run["status"];
export type ExecutionStatus = AgentExecution["status"];
export type AgentName = AgentExecution["agent_name"];
export type ResponseStatus = AIResponse["status"];
export type QAVerdict = NonNullable<AIResponse["qa_verdict"]>;

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}
