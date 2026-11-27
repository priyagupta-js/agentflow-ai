import createClient from "openapi-fetch";

import { config } from "@/lib/config";

import type { paths } from "./schema";

/** Typed HTTP client generated from the backend OpenAPI schema (`npm run gen:api`). */
export const api = createClient<paths>({ baseUrl: config.apiUrl });

/** Error raised for any non-2xx response, parsed from the backend error envelope. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: unknown };
}

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Return `data` or throw an `ApiError`, so React Query sees failures as errors. */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError("Can't reach the API. Is the backend running?", 0, "network_error");
  }
  const { data, error, response } = result;
  if (error !== undefined || !response.ok) {
    const envelope = (error ?? {}) as ErrorEnvelope;
    throw new ApiError(
      envelope.error?.message ?? `Request failed (${response.status})`,
      response.status,
      envelope.error?.code ?? "http_error",
      envelope.error?.details,
    );
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}
