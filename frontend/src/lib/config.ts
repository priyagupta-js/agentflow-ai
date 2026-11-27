/**
 * Single source of frontend configuration.
 * Components must import from here, never read process.env directly.
 * NEXT_PUBLIC_* vars must be referenced literally so Next.js can inline them.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function requiredNumber(name: string, value: string | undefined): number {
  const parsed = Number(required(name, value));
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be a number`);
  }
  return parsed;
}

export const config = {
  apiUrl: required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL),
  runPollIntervalMs: requiredNumber(
    "NEXT_PUBLIC_RUN_POLL_INTERVAL_MS",
    process.env.NEXT_PUBLIC_RUN_POLL_INTERVAL_MS,
  ),
  metricsRefreshIntervalMs: requiredNumber(
    "NEXT_PUBLIC_METRICS_REFRESH_INTERVAL_MS",
    process.env.NEXT_PUBLIC_METRICS_REFRESH_INTERVAL_MS,
  ),
  healthPollIntervalMs: requiredNumber(
    "NEXT_PUBLIC_HEALTH_POLL_INTERVAL_MS",
    process.env.NEXT_PUBLIC_HEALTH_POLL_INTERVAL_MS,
  ),
  defaultPageSize: requiredNumber(
    "NEXT_PUBLIC_DEFAULT_PAGE_SIZE",
    process.env.NEXT_PUBLIC_DEFAULT_PAGE_SIZE,
  ),
  searchDebounceMs: requiredNumber(
    "NEXT_PUBLIC_SEARCH_DEBOUNCE_MS",
    process.env.NEXT_PUBLIC_SEARCH_DEBOUNCE_MS,
  ),
  recentActivityLimit: requiredNumber(
    "NEXT_PUBLIC_RECENT_ACTIVITY_LIMIT",
    process.env.NEXT_PUBLIC_RECENT_ACTIVITY_LIMIT,
  ),
  kbHighlightStart: required(
    "NEXT_PUBLIC_KB_HIGHLIGHT_START",
    process.env.NEXT_PUBLIC_KB_HIGHLIGHT_START,
  ),
  kbHighlightEnd: required("NEXT_PUBLIC_KB_HIGHLIGHT_END", process.env.NEXT_PUBLIC_KB_HIGHLIGHT_END),
  defaultReviewerName: required(
    "NEXT_PUBLIC_DEFAULT_REVIEWER_NAME",
    process.env.NEXT_PUBLIC_DEFAULT_REVIEWER_NAME,
  ),
} as const;
