"use client";

import { useCallback, useEffect, useState } from "react";
import { toApiProblem } from "@/lib/api";
import { fetchSystemMetrics } from "@/lib/proof";
import type { SystemMetrics } from "@/types/api";

export function useSystemMetrics(intervalMs = 5_000) {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      fetchSystemMetrics()
        .then((data) => {
          setMetrics(data);
          setError(null);
        })
        .catch((caught) =>
          setError(
            toApiProblem(caught).status === 403
              ? "Metrik backend khusus admin. Masuk dengan akun Admin untuk melihatnya."
              : "Metrik backend tidak tersedia",
          ),
        )
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), intervalMs);
    return () => window.clearInterval(timer);
  }, [refresh, intervalMs]);

  return { metrics, loading, error, refresh };
}
