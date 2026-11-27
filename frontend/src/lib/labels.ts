import {
  BookOpenCheck,
  type LucideIcon,
  PenLine,
  Search,
  ShieldCheck,
  Tags,
} from "lucide-react";

import type {
  AgentName,
  ExecutionStatus,
  Priority,
  QAVerdict,
  ResponseStatus,
  RunStatus,
  Sentiment,
  TicketCategory,
  TicketChannel,
  TicketStatus,
  Urgency,
} from "@/lib/api/types";

/**
 * Semantic tones. Every status/priority/sentiment maps to one, so color meaning is
 * consistent everywhere: green = done/good, amber = needs attention, red = bad/urgent,
 * indigo = in progress, sky = new/informational, neutral = inactive.
 */
export type Tone = "neutral" | "info" | "brand" | "success" | "warning" | "danger" | "orange";

export const toneClasses: Record<Tone, { badge: string; dot: string; text: string }> = {
  neutral: {
    badge: "bg-zinc-500/10 text-zinc-300 ring-zinc-400/20",
    dot: "bg-zinc-400",
    text: "text-zinc-400",
  },
  info: { badge: "bg-sky-500/10 text-sky-300 ring-sky-400/20", dot: "bg-sky-400", text: "text-sky-400" },
  brand: {
    badge: "bg-indigo-500/10 text-indigo-300 ring-indigo-400/25",
    dot: "bg-indigo-400",
    text: "text-indigo-400",
  },
  success: {
    badge: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20",
    dot: "bg-emerald-400",
    text: "text-emerald-400",
  },
  warning: {
    badge: "bg-amber-500/10 text-amber-300 ring-amber-400/20",
    dot: "bg-amber-400",
    text: "text-amber-400",
  },
  orange: {
    badge: "bg-orange-500/10 text-orange-300 ring-orange-400/20",
    dot: "bg-orange-400",
    text: "text-orange-400",
  },
  danger: { badge: "bg-red-500/10 text-red-300 ring-red-400/20", dot: "bg-red-400", text: "text-red-400" },
};

interface Meta {
  label: string;
  tone: Tone;
}

export const ticketStatusMeta: Record<TicketStatus, Meta> = {
  new: { label: "New", tone: "info" },
  processing: { label: "Processing", tone: "brand" },
  pending_approval: { label: "Pending approval", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  escalated: { label: "Escalated", tone: "orange" },
  failed: { label: "Failed", tone: "danger" },
  rejected: { label: "Rejected", tone: "neutral" },
};

export const priorityMeta: Record<Priority, Meta> = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "info" },
  high: { label: "High", tone: "warning" },
  critical: { label: "Critical", tone: "danger" },
};

export const urgencyMeta: Record<Urgency, Meta> = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "info" },
  high: { label: "High", tone: "warning" },
};

export const sentimentMeta: Record<Sentiment, Meta> = {
  very_negative: { label: "Very negative", tone: "danger" },
  negative: { label: "Negative", tone: "orange" },
  neutral: { label: "Neutral", tone: "neutral" },
  positive: { label: "Positive", tone: "success" },
};

export const categoryLabel: Record<TicketCategory, string> = {
  billing: "Billing",
  technical: "Technical",
  account: "Account",
  shipping: "Shipping",
  product: "Product",
  other: "Other",
};

export const channelLabel: Record<TicketChannel, string> = {
  email: "Email",
  chat: "Chat",
  web: "Web form",
  phone: "Phone",
};

export const runStatusMeta: Record<RunStatus, Meta> = {
  queued: { label: "Queued", tone: "neutral" },
  running: { label: "Running", tone: "brand" },
  succeeded: { label: "Succeeded", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export const executionStatusMeta: Record<ExecutionStatus, Meta> = {
  running: { label: "Running", tone: "brand" },
  succeeded: { label: "Succeeded", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export const responseStatusMeta: Record<ResponseStatus, Meta> = {
  pending_approval: { label: "Pending approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "neutral" },
};

export const verdictMeta: Record<QAVerdict, Meta> = {
  pass: { label: "QA passed", tone: "success" },
  revise: { label: "Needs revision", tone: "warning" },
  escalate: { label: "Escalate", tone: "orange" },
};

export const agentMeta: Record<AgentName, { label: string; description: string; icon: LucideIcon }> =
  {
    classifier: {
      label: "Classification",
      description: "Category, priority, urgency and sentiment",
      icon: Tags,
    },
    retriever: {
      label: "Knowledge retrieval",
      description: "Searches the knowledge base",
      icon: Search,
    },
    resolver: {
      label: "Resolution",
      description: "Drafts a grounded reply",
      icon: PenLine,
    },
    reviewer: {
      label: "Quality review",
      description: "Checks grounding, completeness and tone",
      icon: ShieldCheck,
    },
  };

/** Pipeline order, used to render not-yet-started steps in the timeline. */
export const agentOrder: AgentName[] = ["classifier", "retriever", "resolver", "reviewer"];

export const kbIcon = BookOpenCheck;

export const ticketStatuses = Object.keys(ticketStatusMeta) as TicketStatus[];
export const priorities = Object.keys(priorityMeta) as Priority[];
export const categories = Object.keys(categoryLabel) as TicketCategory[];
export const channels = Object.keys(channelLabel) as TicketChannel[];
