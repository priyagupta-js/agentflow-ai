"use client"; // runs in the browser, so it can call the API and use state

import { CheckCircle2, RotateCw, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getHealth } from "@/lib/api";
import { config } from "@/lib/config";

const LOADING = { status: "loading", data: null, error: null };

/** Calls the backend and turns the result (or error) into page state. */
async function loadHealth() {
  try {
    const data = await getHealth();
    return { status: "ok", data, error: null };
  } catch (error) {
    return { status: "error", data: null, error: error.message };
  }
}

/**
 * Phase 2 page: proves the frontend can reach the backend.
 * Replaced by the real home page in Phase 4.
 */
export default function Home() {
  // status: "loading" | "ok" | "error"
  const [state, setState] = useState(LOADING);

  // Run once when the page first loads.
  // `ignore` prevents updating state if the page unmounts before the request finishes.
  useEffect(() => {
    let ignore = false;
    loadHealth().then((result) => {
      if (!ignore) setState(result);
    });
    return () => {
      ignore = true;
    };
  }, []);

  // "Check again" button
  async function check() {
    setState(LOADING);
    setState(await loadHealth());
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6 rounded-xl border p-6">
        <div>
          <h1 className="text-xl font-semibold">AgentFlow AI</h1>
          <p className="text-muted-foreground text-sm">Phase 2 · frontend ↔ backend connection check</p>
        </div>

        <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4">
          {state.status === "ok" && <CheckCircle2 className="mt-0.5 size-5 text-emerald-500" />}
          {state.status === "error" && <XCircle className="mt-0.5 size-5 text-red-500" />}
          {state.status === "loading" && <RotateCw className="mt-0.5 size-5 animate-spin text-muted-foreground" />}

          <div className="space-y-1 text-sm">
            {state.status === "loading" && <p>Checking API…</p>}
            {state.status === "ok" && (
              <>
                <p className="font-medium">API connected</p>
                <p className="text-muted-foreground">
                  {state.data.app} v{state.data.version} · {state.data.env}
                </p>
              </>
            )}
            {state.status === "error" && (
              <>
                <p className="font-medium">API not reachable</p>
                <p className="text-muted-foreground">{state.error}</p>
              </>
            )}
            <p className="text-muted-foreground font-mono text-xs">{config.apiUrl}/health</p>
          </div>
        </div>

        <Button variant="outline" onClick={check} className="w-full">
          <RotateCw data-icon="inline-start" />
          Check again
        </Button>
      </div>
    </main>
  );
}
