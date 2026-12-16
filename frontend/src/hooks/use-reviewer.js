"use client";

import { useCallback, useSyncExternalStore } from "react";

import { config } from "@/lib/config";

/**
 * Who approves / rejects replies (`reviewed_by`). There's no login in v2, so the
 * name is kept in this browser's localStorage and can be changed in the sidebar.
 */
const STORAGE_KEY = "agentflow.reviewer";
const listeners = new Set();

function read() {
  try {
    return localStorage.getItem(STORAGE_KEY) || config.defaultReviewerName;
  } catch {
    return config.defaultReviewerName; // storage blocked (private mode)
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReviewer() {
  // useSyncExternalStore = read a value that lives outside React, and re-render when it changes
  const name = useSyncExternalStore(subscribe, read, () => config.defaultReviewerName);

  const setName = useCallback((next) => {
    try {
      localStorage.setItem(STORAGE_KEY, next.trim());
    } catch {
      // ignore: keep the default
    }
    listeners.forEach((notify) => notify());
  }, []);

  return { name, setName };
}
