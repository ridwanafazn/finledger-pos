"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, toApiProblem } from "@/lib/api";
import { toQuery } from "@/lib/catalog";
import type { PageResponse, ProductResponse } from "@/types/api";

const SIZE = 24;

const fetchShelf = async (query: string, page: number) =>
  (
    await api.get<PageResponse<ProductResponse>>(
      `/products?${query}&page=${page}&size=${SIZE}`,
      { skipErrorToast: true },
    )
  ).data;

/**
 * Products of one store, a page at a time. The previous answer stays on the
 * shelf while a new search is under way, and late answers are dropped.
 */
export function useShelf(filter: {
  locationId: string;
  category: string;
  q: string;
}) {
  const query = toQuery(filter);
  const [shelf, setShelf] = useState<{
    query: string;
    products: ProductResponse[];
    total: number;
    /** The page to ask for next, or null at the end. */
    next: number | null;
  } | null>(null);
  const [error, setError] = useState<{ query: string; text: string } | null>(
    null,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [version, setVersion] = useState(0);
  const latest = useRef(query);

  useEffect(() => {
    let stale = false;
    latest.current = query;
    fetchShelf(query, 0).then(
      ({ content, page }) => {
        if (stale) return;
        setError(null);
        setShelf({
          query,
          products: content,
          total: page.totalElements,
          next: page.totalPages > 1 ? 1 : null,
        });
      },
      (caught: unknown) => {
        const { detail, title } = toApiProblem(caught);
        if (!stale) setError({ query, text: detail ?? title });
      },
    );
    return () => {
      stale = true;
    };
  }, [query, version]);

  async function more() {
    if (!shelf || shelf.next === null || loadingMore) return;
    const { next } = shelf;
    setLoadingMore(true);
    try {
      const { content, page } = await fetchShelf(shelf.query, next);
      if (latest.current !== shelf.query) return;
      setError(null);
      setShelf((current) => {
        if (current?.query !== shelf.query || current.next !== next) {
          return current;
        }
        const seen = new Set(current.products.map((item) => item.sku));
        return {
          ...current,
          // A product added meanwhile moves the pages, so one can come twice.
          products: [
            ...current.products,
            ...content.filter((item) => !seen.has(item.sku)),
          ],
          next: next + 1 < page.totalPages ? next + 1 : null,
        };
      });
    } catch (caught) {
      const { detail, title } = toApiProblem(caught);
      setError({ query: shelf.query, text: detail ?? title });
    } finally {
      setLoadingMore(false);
    }
  }

  const retry = useCallback(() => setVersion((current) => current + 1), []);
  return {
    shelf,
    /** An answer for the current filter has not arrived yet. */
    waiting: shelf?.query !== query && error?.query !== query,
    error: error?.query === query ? error.text : null,
    more,
    loadingMore,
    retry,
  };
}
