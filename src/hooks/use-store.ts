"use client";

import { useCallback, useEffect, useState } from "react";
import { toApiProblem } from "@/lib/api";
import { ensureStore, useStoredStore } from "@/lib/store";

/** The chosen store, checked once against the backend. */
export function useStore() {
  const store = useStoredStore();
  const [problem, setProblem] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    ensureStore().then(
      (found) => {
        if (!stale) setProblem(found ? null : "Belum ada toko yang buka.");
      },
      (caught: unknown) => {
        const { detail, title } = toApiProblem(caught);
        if (!stale) setProblem(detail ?? title);
      },
    );
    return () => {
      stale = true;
    };
  }, [version]);

  const retry = useCallback(() => setVersion((current) => current + 1), []);
  return { store, problem, retry };
}
