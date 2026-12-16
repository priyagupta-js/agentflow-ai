"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Load data from the API with loading / error / refetch handled the same way everywhere.
 *
 *   const { data, error, loading, refetch } = useApi(() => getTicket(id), [id]);
 *
 * `deps` works like useEffect's dependency list: when it changes, the data reloads.
 */
export function useApi(fetcher, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [version, setVersion] = useState(0); // bump to reload

  useEffect(() => {
    let ignore = false; // the component re-rendered or unmounted before the request finished
    fetcher().then(
      (data) => !ignore && setState({ data, error: null, loading: false }),
      (error) => !ignore && setState((s) => ({ data: s.data, error, loading: false })),
    );
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass their own deps
  }, [...deps, version]);

  // Keep showing the old data while reloading (no flicker); `loading` is only true on first load
  const refetch = useCallback(() => setVersion((v) => v + 1), []);

  return { ...state, refetch };
}
