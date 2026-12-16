/**
 * The ONLY place the frontend reads environment variables.
 * Components import `config` from here instead of using process.env directly.
 *
 * Note: NEXT_PUBLIC_* values are written into the JS bundle at build time,
 * so each one must be referenced literally (process.env.NEXT_PUBLIC_...).
 */

function required(name, value) {
  if (!value) {
    throw new Error(`Missing environment variable: ${name} (see frontend/.env.example)`);
  }
  return value;
}

export const config = {
  apiUrl: required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL),
  apiTimeoutMs: Number(required("NEXT_PUBLIC_API_TIMEOUT_MS", process.env.NEXT_PUBLIC_API_TIMEOUT_MS)),
};
