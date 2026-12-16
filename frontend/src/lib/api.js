/**
 * All calls to the backend go through this file.
 * Pages never call fetch() directly — they call functions like getHealth().
 */

import { config } from "@/lib/config";

async function request(path, options = {}) {
  const url = `${config.apiUrl}${path}`;
  let response;

  try {
    response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      // fetch() has no timeout by default: if the server accepts the connection
      // but never answers (e.g. backend paused with Ctrl+Z), it waits forever.
      signal: AbortSignal.timeout(config.apiTimeoutMs),
      ...options,
    });
  } catch (error) {
    const message =
      error.name === "TimeoutError"
        ? `The API at ${config.apiUrl} didn't respond within ${config.apiTimeoutMs / 1000}s.`
        : `Can't reach the API at ${config.apiUrl}. Is the backend running?`;
    console.error(`[api] ${options.method ?? "GET"} ${url} failed:`, error);
    throw new Error(message);
  }

  if (!response.ok) {
    console.error(`[api] ${options.method ?? "GET"} ${url} → ${response.status}`);
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export function getHealth() {
  return request("/health");
}
