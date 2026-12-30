"use client";

import { useCallback, useEffect, useState } from "react";
import { api, toApiProblem } from "@/lib/api";
import type { ApiProblem, PageResponse } from "@/types/api";

/** Repeats while the tab is visible; without an interval it does nothing. */
export function useRepeat(action: () => void, everyMs?: number) {
  useEffect(() => {
    if (!everyMs) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) action();
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [action, everyMs]);
}

/** One answer. Changing the URL or `reload()` fetches it again; null waits. */
export function useGet<T>(url: string | null, everyMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiProblem | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!url) return;
    let stale = false;
    api
      .get<T>(url, { skipErrorToast: true })
      .then(
        (response) => {
          if (stale) return;
          setData(response.data);
          setError(null);
        },
        (caught: unknown) => {
          if (!stale) setError(toApiProblem(caught));
        },
      );
    return () => {
      stale = true;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  useRepeat(reload, everyMs);
  return { data, error, reload };
}

/** One page of a list. */
export function usePage<T>(url: string, everyMs?: number) {
  return useGet<PageResponse<T>>(url, everyMs);
}
