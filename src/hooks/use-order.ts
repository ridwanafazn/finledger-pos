"use client";

import { useCallback, useEffect, useState } from "react";
import { toApiProblem } from "@/lib/api";
import { fetchOrder, isMoving, isPaying } from "@/lib/orders";
import type { ApiProblem, OrderResponse } from "@/types/api";
import { useRepeat } from "./use-page";

/** One order, refreshed while the store may still change it. */
export function useOrder(id: string) {
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [error, setError] = useState<ApiProblem | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    let stale = false;
    fetchOrder(id).then(
      (next) => {
        if (stale) return;
        setOrder(next);
        setError(null);
      },
      (caught: unknown) => {
        if (!stale) setError(toApiProblem(caught));
      },
    );
    return () => {
      stale = true;
    };
  }, [id, version]);

  useRepeat(
    reload,
    !order || !isMoving(order) ? undefined : isPaying(order) ? 3_000 : 15_000,
  );
  return { order, error, reload, setOrder };
}
