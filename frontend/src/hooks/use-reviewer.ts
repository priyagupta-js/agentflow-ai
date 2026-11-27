"use client";

import { useCallback, useSyncExternalStore } from "react";

import { config } from "@/lib/config";

/**
 * Reviewer identity used for approve/reject (`reviewed_by`). There is no auth yet
 * (ADR-009), so the name lives in this browser's localStorage.
 */
const STORAGE_KEY = "agentflow.reviewerName";
const listeners = new Set<() => void>();

function read(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || config.defaultReviewerName;
  } catch {
    return config.defaultReviewerName;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReviewer() {
  const name = useSyncExternalStore(subscribe, read, () => config.defaultReviewerName);

  const setName = useCallback((next: string) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next.trim());
    } catch {
      // storage unavailable (private mode); keep the default
    }
    listeners.forEach((l) => l());
  }, []);

  return { name, setName };
}
