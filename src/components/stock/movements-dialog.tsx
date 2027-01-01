"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { PagedList } from "@/components/ui/paged-list";
import { usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatDateTime, formatNumber } from "@/lib/format";
import { MOVEMENT_LABEL } from "@/lib/stock";
import type {
  LocationResponse,
  StockMovementResponse,
  StockResponse,
} from "@/types/api";

/** Every change of one product at one place. They are never edited or removed. */
export function MovementsDialog({
  place,
  item,
  onClose,
}: {
  place: LocationResponse;
  item: StockResponse;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const { data, error, reload } = usePage<StockMovementResponse>(
    `/stock/movements?${toQuery({ locationId: place.id, sku: item.sku, page, size: 8 })}`,
  );

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
            {item.name}
          </DialogTitle>
          <p className="mt-1 text-sm text-ink-700">
            {item.unit}, {place.name}
          </p>
          <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-border py-3">
            {(
              [
                ["Di rak", item.onHand],
                ["Dipesan", item.reserved],
                ["Bisa dijual", item.available],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs">{label}</dt>
                <dd className="text-xl font-bold tabular-nums">
                  {formatNumber(value)}
                </dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-5 text-lg font-bold">Riwayat pergerakan</h3>
          <PagedList
            name="pergerakan"
            data={
              data && {
                ...data,
                content: data.content.map((move) => ({
                  ...move,
                  id: String(move.id),
                })),
              }
            }
            error={error}
            empty="Belum ada pergerakan."
            onRetry={reload}
            onPage={setPage}
          >
            {(move) => (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {MOVEMENT_LABEL[move.type] ?? move.type}
                  </p>
                  <p className="break-words text-xs">
                    {formatDateTime(move.createdAt)}, oleh {move.actor}
                  </p>
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  <span className="block font-bold">
                    {move.quantity > 0 ? "+" : "−"}
                    {formatNumber(Math.abs(move.quantity))}
                  </span>
                  <span className="block text-xs">
                    menjadi {formatNumber(move.balanceAfter)}
                  </span>
                </p>
              </div>
            )}
          </PagedList>
        </div>
      </DialogContent>
    </Dialog>
  );
}
