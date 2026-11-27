import { format, formatDistanceToNowStrict } from "date-fns";

/** The API returns naive UTC timestamps (SQLite); treat them as UTC. */
export function parseApiDate(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
}

export function timeAgo(value: string): string {
  return `${formatDistanceToNowStrict(parseApiDate(value))} ago`;
}

export function absoluteTime(value: string): string {
  return format(parseApiDate(value), "MMM d, yyyy 'at' HH:mm:ss");
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("en");

export function formatNumber(value: number | null | undefined, opts?: { compact?: boolean }) {
  if (value === null || value === undefined) return "—";
  return opts?.compact ? compact.format(value) : integer.format(Math.round(value));
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  return seconds < 60 ? `${seconds.toFixed(1)} s` : `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
}

export function formatPercent(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined) return "—";
  return `${Math.round(ratio * 100)}%`;
}

/** Costs arrive as decimal strings; null means pricing.yaml has no entry for the model. */
export function formatCost(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const n = Number(value);
  if (n === 0) return "$0.00";
  return n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`;
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}
