/**
 * All calls to the backend go through this file.
 * Pages never call fetch() directly — they call the functions at the bottom.
 */

import { config } from "@/lib/config";

/** Error with the HTTP status, so pages can react to 404 / 409 differently. */
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Turn FastAPI's error body into one readable sentence. */
function readError(body, status) {
  const detail = body?.detail;
  if (typeof detail === "string") return detail; // 404 / 409: {"detail": "..."}
  if (Array.isArray(detail)) {
    // 422: [{"loc": ["body", "customer_email"], "msg": "value is not a valid email address"}]
    return detail.map((d) => `${d.loc?.at(-1) ?? "field"}: ${d.msg}`).join("; ");
  }
  return `Request failed (${status})`;
}

async function request(path, { method = "GET", body, query } = {}) {
  const url = new URL(`${config.apiUrl}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // fetch() has no timeout by default: if the server accepts the connection
      // but never answers (e.g. backend paused with Ctrl+Z), it waits forever.
      signal: AbortSignal.timeout(config.apiTimeoutMs),
    });
  } catch (error) {
    // Expected when the backend is down, so warn (not error) to keep the dev overlay quiet
    console.warn(`[api] ${method} ${url} failed:`, error.name);
    throw new ApiError(
      error.name === "TimeoutError"
        ? `The API didn't respond within ${config.apiTimeoutMs / 1000}s.`
        : `Can't reach the API at ${config.apiUrl}. Is the backend running?`,
      0,
    );
  }

  if (response.status === 204) return null; // e.g. DELETE
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(readError(data, response.status), response.status);
  return data;
}

// --- Health ---
export const getHealth = () => request("/health");

// --- Customer portal ---
export const submitTicket = (body) => request("/tickets", { method: "POST", body });
export const getTicketStatus = (id) => request(`/tickets/${id}/status`);

// --- Dashboard: tickets ---
export const listTickets = (query) => request("/tickets", { query });
export const getTicket = (id) => request(`/tickets/${id}`);
export const writeReply = (ticketId, body) =>
  request(`/tickets/${ticketId}/replies`, { method: "POST", body: { body } });

// --- Dashboard: replies (human review) ---
export const editReply = (id, body) => request(`/replies/${id}`, { method: "PATCH", body: { body } });
export const sendReply = (id, reviewedBy) =>
  request(`/replies/${id}/send`, { method: "POST", body: { reviewed_by: reviewedBy } });
export const rejectReply = (id, reviewedBy, note) =>
  request(`/replies/${id}/reject`, {
    method: "POST",
    body: { reviewed_by: reviewedBy, review_note: note },
  });

// --- Dashboard: knowledge base ---
export const listArticles = (query) => request("/kb/articles", { query });
export const createArticle = (body) => request("/kb/articles", { method: "POST", body });
export const updateArticle = (id, body) => request(`/kb/articles/${id}`, { method: "PATCH", body });
export const deleteArticle = (id) => request(`/kb/articles/${id}`, { method: "DELETE" });
