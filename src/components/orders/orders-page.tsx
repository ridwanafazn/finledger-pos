"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { PagedList } from "@/components/ui/paged-list";
import { usePage } from "@/hooks/use-page";
import { formatDateTime, formatMoney } from "@/lib/format";
import { orderLabel } from "@/lib/orders";
import type { OrderResponse } from "@/types/api";

export function OrdersPage() {
  const [page, setPage] = useState(0);
  const { data, error, reload } = usePage<OrderResponse>(
    `/orders?page=${page}&size=12`,
    30_000,
  );
  return (
    <div className="mx-auto max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Pesanan</h1>
      <PagedList
        name="pesanan"
        data={data}
        error={error}
        empty="Belum ada pesanan. Barang yang Anda bayar di halaman Belanja muncul di sini."
        onRetry={reload}
        onPage={setPage}
      >
        {(order) => (
          <Link
            href={`/pesanan/${order.id}`}
            className="flex min-h-18 items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-label"
          >
            <ShoppingBag aria-hidden="true" className="size-6 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{orderLabel(order)}</span>
              <span className="block break-words text-sm">
                {order.items[0]?.name}
                {order.items.length > 1
                  ? ` dan ${order.items.length - 1} barang lain`
                  : ""}
              </span>
              <span className="block text-xs text-ink-700">
                {order.store.name}, {formatDateTime(order.createdAt)}
              </span>
            </span>
            <span className="shrink-0 font-bold tabular-nums">
              {formatMoney(order.total, "IDR")}
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
          </Link>
        )}
      </PagedList>
    </div>
  );
}
