"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CircleCheck, Coins } from "lucide-react";
import { JournalPanel } from "@/components/journal/journal-panel";
import { Button } from "@/components/ui/button";
import { formatMoney, formatNumber } from "@/lib/format";
import { useStoredStore } from "@/lib/store";
import type { OrderResponse } from "@/types/api";

export type PointsState = "none" | "pending" | "credited" | "late";

function pointsMessage(state: PointsState, earned: number): string {
  const points = formatNumber(earned);
  switch (state) {
    case "pending":
      return `${points} poin sedang dikirim ke dompet Anda.`;
    case "credited":
      return `${points} poin sudah masuk ke dompet Anda.`;
    case "late":
      return `${points} poin belum masuk. Poin tetap tercatat dan masuk otomatis setelah antreannya diproses.`;
    default:
      return "Belanja ini tidak menghasilkan poin.";
  }
}

export function Receipt({
  order,
  points,
  onDone,
}: {
  order: OrderResponse;
  points: PointsState;
  onDone: () => void;
}) {
  const store = useStoredStore();
  const heading = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    // Two receipts exist (sheet and sidebar); only the visible one takes focus.
    if (heading.current?.offsetParent) heading.current.focus();
  }, []);

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        <p
          ref={heading}
          tabIndex={-1}
          className="mb-4 flex items-center gap-2.5 text-lg font-bold leading-snug outline-none"
        >
          <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-ok" />
          <span>
            Pembayaran {formatMoney(order.total, "IDR")} berhasil
          </span>
        </p>
        <p className="mb-4 text-sm">
          Pesanan <span className="font-bold">{order.orderNumber}</span>{" "}
          {order.fulfillment === "DELIVERY"
            ? "akan disiapkan lalu diantar."
            : `akan disiapkan di ${order.store.name}. Sebutkan nomor ini saat mengambil.`}
        </p>
        {order.paymentTransactionId ? (
          <JournalPanel
            transactionId={order.paymentTransactionId}
            store={store}
          />
        ) : null}
        <p
          role="status"
          className="mt-3 flex items-center gap-2.5 rounded-md border border-border px-3.5 py-3 text-sm"
        >
          <Coins aria-hidden="true" className="size-5 shrink-0 text-poin" />
          {pointsMessage(points, order.pointsEarned)}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-border px-5 py-4">
        <Button variant="outline" size="lg" asChild>
          <Link href={`/pesanan/${order.id}`}>Lihat pesanan</Link>
        </Button>
        <Button size="lg" onClick={onDone}>
          Belanja lagi
        </Button>
      </div>
    </>
  );
}
