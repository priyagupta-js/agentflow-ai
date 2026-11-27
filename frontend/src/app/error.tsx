"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/states";

/** Route-level error boundary: keeps the shell usable and offers a retry. */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState error={error} onRetry={retry} className="mt-16" />;
}
