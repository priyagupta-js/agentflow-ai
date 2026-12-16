/**
 * The ONLY place the frontend reads environment variables.
 * Components import `config` from here instead of using process.env directly.
 *
 * Note: NEXT_PUBLIC_* values are written into the JS bundle at build time,
 * so each one must be referenced literally (process.env.NEXT_PUBLIC_...).
 * After changing .env.local, restart `npm run dev`.
 */

function required(name, value) {
  if (!value) {
    throw new Error(`Missing environment variable: ${name} (see frontend/.env.example)`);
  }
  return value;
}

function requiredNumber(name, value) {
  const number = Number(required(name, value));
  if (Number.isNaN(number)) throw new Error(`Environment variable ${name} must be a number`);
  return number;
}

export const config = {
  apiUrl: required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL),
  apiTimeoutMs: requiredNumber("NEXT_PUBLIC_API_TIMEOUT_MS", process.env.NEXT_PUBLIC_API_TIMEOUT_MS),
  pageSize: requiredNumber("NEXT_PUBLIC_PAGE_SIZE", process.env.NEXT_PUBLIC_PAGE_SIZE),
  recentTickets: requiredNumber("NEXT_PUBLIC_RECENT_TICKETS", process.env.NEXT_PUBLIC_RECENT_TICKETS),
  defaultReviewerName: required(
    "NEXT_PUBLIC_DEFAULT_REVIEWER_NAME",
    process.env.NEXT_PUBLIC_DEFAULT_REVIEWER_NAME,
  ),
};
