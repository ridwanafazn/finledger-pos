"use client";

import { useCallback, useEffect, useState } from "react";
import { api, toApiProblem } from "@/lib/api";
import type { ApiProblem, PageResponse } from "@/types/api";

/** One page of a list. Changing the URL or `reload()` fetches it again. */
export function usePage<T>(url: string) {
  const [data, setData] = useState<PageResponse<T> | null>(null);
  const [error, setError] = useState<ApiProblem | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    api
      .get<PageResponse<T>>(url, { skipErrorToast: true })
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
  return { data, error, reload };
}
