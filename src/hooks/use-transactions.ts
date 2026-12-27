"use client";

import { useEffect, useState } from "react";
import { api, toApiProblem } from "@/lib/api";
import { getWalletOwnerId } from "@/lib/auth";
import type {
  ApiProblem,
  PageResponse,
  TransactionDetailResponse,
  TransactionSummaryResponse,
} from "@/types/api";

export const TRANSACTION_PAGE_SIZE = 12;
/** Largest page the backend returns. */
const MAX_SIZE = 100;

/** Newest transactions first. Refetches when the wallet `version` changes. */
export function useTransactions(size: number, version: number) {
  const [items, setItems] = useState<TransactionSummaryResponse[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<ApiProblem | null>(null);
  const safeSize = Math.min(size, MAX_SIZE);

  useEffect(() => {
    let cancelled = false;
    api
      .get<PageResponse<TransactionSummaryResponse>>("/ledger/transactions", {
        params: { size: safeSize },
        skipErrorToast: true,
      })
      .then(({ data }) => {
        if (cancelled) return;
        setItems(data.content);
        setTotal(data.page.totalElements);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(toApiProblem(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [safeSize, version]);

  return {
    items,
    error,
    hasMore: items !== null && total > items.length && safeSize < MAX_SIZE,
  };
}

// Journals are immutable, so a loaded one never goes stale. The owner is part
// of the key because this outlives a sign-out in the same tab.
const journalKey = (id: string) => `${getWalletOwnerId()}:${id}`;
const journals = new Map<string, TransactionDetailResponse>();

export function useJournal(id: string | null) {
  const [loaded, setLoaded] = useState<TransactionDetailResponse | null>(null);
  const [failed, setFailed] = useState<{
    id: string;
    problem: ApiProblem;
  } | null>(null);

  useEffect(() => {
    if (!id || journals.has(journalKey(id))) return;
    let cancelled = false;
    api
      .get<TransactionDetailResponse>(`/ledger/transactions/${id}`, {
        skipErrorToast: true,
      })
      .then(({ data }) => {
        journals.set(journalKey(id), data);
        if (!cancelled) setLoaded(data);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setFailed({ id, problem: toApiProblem(caught) });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const journal = id
    ? (journals.get(journalKey(id)) ?? (loaded?.id === id ? loaded : null))
    : null;
  return {
    journal,
    error: !journal && failed?.id === id ? failed.problem : null,
  };
}
