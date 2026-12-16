/**
 * Labels + colors for every status. One mapping, so a color means the same thing
 * everywhere: sky = new, indigo = in progress, amber = needs attention,
 * orange = escalated, green = done, red = bad, zinc = inactive.
 */

export const toneClasses = {
  neutral: { badge: "bg-zinc-500/10 text-zinc-300 ring-zinc-400/20", dot: "bg-zinc-400" },
  info: { badge: "bg-sky-500/10 text-sky-300 ring-sky-400/20", dot: "bg-sky-400" },
  brand: { badge: "bg-indigo-500/10 text-indigo-300 ring-indigo-400/25", dot: "bg-indigo-400" },
  success: { badge: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/20", dot: "bg-emerald-400" },
  warning: { badge: "bg-amber-500/10 text-amber-300 ring-amber-400/20", dot: "bg-amber-400" },
  orange: { badge: "bg-orange-500/10 text-orange-300 ring-orange-400/20", dot: "bg-orange-400" },
  danger: { badge: "bg-red-500/10 text-red-300 ring-red-400/20", dot: "bg-red-400" },
};

export const ticketStatus = {
  new: { label: "New", tone: "info" },
  processing: { label: "Processing", tone: "brand" },
  pending_review: { label: "Needs review", tone: "warning" },
  escalated: { label: "Escalated", tone: "orange" },
  sent: { label: "Sent", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  failed: { label: "Failed", tone: "danger" },
};

export const replyStatus = {
  draft: { label: "Draft", tone: "warning" },
  sent: { label: "Sent", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

export const priority = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "info" },
  high: { label: "High", tone: "warning" },
  critical: { label: "Critical", tone: "danger" },
};

export const sentiment = {
  positive: { label: "Positive", tone: "success" },
  neutral: { label: "Neutral", tone: "neutral" },
  negative: { label: "Negative", tone: "orange" },
  angry: { label: "Angry", tone: "danger" },
};

export const category = {
  billing: "Billing",
  account: "Account",
  shipping: "Shipping",
  technical: "Technical",
  product: "Product",
  other: "Other",
};

/** Options for <FilterSelect> */
export const toOptions = (map) =>
  Object.entries(map).map(([value, meta]) => ({ value, label: typeof meta === "string" ? meta : meta.label }));
