"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { refundValue } from "@/components/refund/refund-value";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrder } from "@/hooks/use-order";
import { useIsAdmin } from "@/hooks/use-session";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatMoney, formatTime } from "@/lib/format";
import {
  cancelOrder,
  isPaying,
  ORDER_LABEL,
  orderLabel,
  payOrder,
  returnable,
} from "@/lib/orders";
import type { OrderResponse, RefundResponse } from "@/types/api";
import { RefundRequestDialog } from "./refund-request-dialog";

const REFUND_LABEL: Record<RefundResponse["status"], string> = {
  REQUESTED: "Menunggu keputusan admin",
  COMPLETED: "Uang sudah kembali",
  REJECTED: "Ditolak",
};

function explain(order: OrderResponse): string {
  const delivery = order.fulfillment === "DELIVERY";
  if (isPaying(order)) {
    return "Tidak perlu membayar lagi. Halaman ini berubah sendiri begitu hasilnya pasti.";
  }
  switch (order.status) {
    case "PENDING_PAYMENT":
      return `Barang disimpan untuk Anda sampai pukul ${formatTime(order.expiresAt).slice(0, 5)}.`;
    case "PAID":
      return `${order.store.name} akan segera menyiapkannya.`;
    case "PREPARING":
      return `${order.store.name} sedang mengumpulkan barangnya.`;
    case "READY":
      return delivery
        ? "Menunggu kurir."
        : `Ambil di ${order.store.name}, ${order.store.city}, dan sebutkan nomor pesanan.`;
    case "OUT_FOR_DELIVERY":
      return `Kurir menuju ${order.deliveryAddress}.`;
    case "EXPIRED":
      return "Tidak dibayar tepat waktu, jadi barangnya dilepas. Saldo tidak terpotong.";
    case "CANCELLED":
      return "Saldo tidak terpotong.";
    case "REFUNDED":
      return "Semua barang di pesanan ini sudah dikembalikan.";
    default:
      return delivery ? "Barang sudah diterima." : "Barang sudah diambil.";
  }
}

export function OrderDetail({ id }: { id: string }) {
  const { order, error, reload, setOrder } = useOrder(id);
  const admin = useIsAdmin();
  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <Link
        href={admin ? "/pengembalian" : "/pesanan"}
        className="-ml-1 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        {admin ? "Pengembalian" : "Semua pesanan"}
      </Link>
      {order ? (
        <Order
          order={order}
          canAct={admin === false}
          reload={reload}
          setOrder={setOrder}
        />
      ) : error ? (
        <Notice tone="danger" className="mt-4">
          <p>
            {error.status === 404
              ? "Pesanan ini tidak ada di akun Anda."
              : `Pesanan tidak dapat dimuat. ${error.detail ?? error.title}`}
          </p>
          {error.status === 404 ? null : (
            <Button variant="outline" className="mt-3" onClick={reload}>
              Coba lagi
            </Button>
          )}
        </Notice>
      ) : (
        <div role="status" className="mt-4 grid gap-3">
          <span className="sr-only">Memuat pesanan</span>
          <Skeleton className="h-20" />
          <Skeleton className="h-60" />
        </div>
      )}
    </div>
  );
}

function Order({
  order,
  canAct,
  reload,
  setOrder,
}: {
  order: OrderResponse;
  canAct: boolean;
  reload: () => void;
  setOrder: (order: OrderResponse) => void;
}) {
  const [asking, setAsking] = useState(false);
  const canReturn = canAct && returnable(order).length > 0;
  return (
    <>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        {orderLabel(order)}
      </h1>
      <p role="status" className="mt-1 break-words text-ink-700">
        {explain(order)}
      </p>
      {canAct && order.status === "PENDING_PAYMENT" && !isPaying(order) ? (
        <Unpaid order={order} onChange={setOrder} onRefused={reload} />
      ) : null}

      <h2 className="mt-7 text-xl font-bold">Barang</h2>
      <ul className="mt-2 border-t border-border">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="flex justify-between gap-4 border-b border-border py-2.5"
          >
            <span className="min-w-0">
              <span className="block break-words font-semibold">
                {item.name}
              </span>
              <span className="block text-sm text-ink-700">
                {item.quantity} × {formatMoney(item.unitPrice, "IDR")}
                {item.refundedQuantity
                  ? `, ${item.refundedQuantity} dikembalikan`
                  : ""}
              </span>
            </span>
            <span className="shrink-0 tabular-nums">
              {formatMoney(item.unitPrice * item.quantity, "IDR")}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 tabular-nums">
        {[
          ...(order.discount
            ? [
                ["Harga barang", formatMoney(order.subtotal, "IDR")],
                ["Potongan voucher", `−${formatMoney(order.discount, "IDR")}`],
              ]
            : []),
          ["Total", formatMoney(order.total, "IDR")],
          ...(order.paidPoints
            ? [
                ["Dibayar dari saldo", formatMoney(order.paidIdr, "IDR")],
                ["Dibayar dari A-Poin", formatMoney(order.paidPoints, "A_POIN")],
              ]
            : []),
        ].map(([term, value]) => (
          <div
            key={term}
            className="flex justify-between gap-4 py-1 has-[dt[data-total]]:font-bold"
          >
            <dt data-total={term === "Total" ? "" : undefined}>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {order.refunds.length ? (
        <>
          <h2 className="mt-7 text-xl font-bold">Pengembalian</h2>
          <ul className="mt-2 border-t border-border">
            {order.refunds.map((refund) => (
              <li key={refund.id} className="border-b border-border py-2.5">
                <p className="flex justify-between gap-4 font-semibold">
                  {REFUND_LABEL[refund.status]}
                  <span className="shrink-0 tabular-nums">
                    {refundValue(refund)}
                  </span>
                </p>
                <p className="break-words text-sm">
                  {refund.items
                    .map((item) => `${item.quantity} × ${item.name}`)
                    .join(", ")}
                </p>
                <p className="break-words text-sm text-ink-700">
                  Alasan: {refund.reason}
                  {refund.note ? `. Catatan admin: ${refund.note}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {canReturn ? (
        <Button
          variant="outline"
          className="mt-5"
          aria-haspopup="dialog"
          onClick={() => setAsking(true)}
        >
          Ajukan pengembalian
        </Button>
      ) : null}

      <h2 className="mt-7 text-xl font-bold">Rincian</h2>
      <dl className="mt-2 border-t border-border">
        {[
          ["Nomor pesanan", order.orderNumber],
          ["Toko", `${order.store.name}, ${order.store.city}`],
          order.fulfillment === "DELIVERY"
            ? ["Diantar ke", order.deliveryAddress]
            : ["Cara terima", "Ambil di toko"],
        ].map(([term, value]) => (
          <div
            key={term}
            className="flex min-h-11 items-center justify-between gap-4 border-b border-border py-2"
          >
            <dt className="shrink-0">{term}</dt>
            <dd className="min-w-0 break-words text-right font-semibold">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {order.history?.length ? (
        <>
          <h2 className="mt-7 text-xl font-bold">Perjalanan pesanan</h2>
          <ol className="mt-2">
            {order.history.map((step) => (
              <li
                key={step.at + step.status}
                className="flex justify-between gap-4 py-1.5"
              >
                <span>
                  {step.status === "READY"
                    ? orderLabel({ ...order, status: "READY" })
                    : ORDER_LABEL[step.status]}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-ink-700">
                  {formatDateTime(step.at)}
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {order.paymentTransactionId ? (
        <Button variant="outline" className="mt-5" asChild>
          <Link href={`/ledger?tx=${order.paymentTransactionId}`}>
            Lihat jurnal pembayaran
          </Link>
        </Button>
      ) : null}

      {asking ? (
        <RefundRequestDialog
          order={order}
          onDone={() => {
            setAsking(false);
            reload();
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

/** Reached when a payment was interrupted, or refused after the order was made. */
function Unpaid({
  order,
  onChange,
  onRefused,
}: {
  order: OrderResponse;
  onChange: (order: OrderResponse) => void;
  onRefused: () => void;
}) {
  const { idr, refresh } = useWalletContext();
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const short = idr !== null && idr !== undefined && idr.balance < order.total;

  async function run(kind: "pay" | "cancel") {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      onChange(
        await (kind === "pay"
          ? payOrder(order.id, { idr: order.total, points: 0 })
          : cancelOrder(order.id)),
      );
      void refresh();
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setError(
        status >= 400 && status < 500
          ? (detail ?? title)
          : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; pesanan ini tidak akan ditagih dua kali.",
      );
      // It may have been paid, cancelled or expired in the meantime.
      onRefused();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 grid gap-3">
      {short ? (
        <Notice tone="danger">
          Saldo kurang {formatMoney(order.total - idr.balance, "IDR")}. Batalkan
          pesanan ini, lalu pesan lagi memakai A-Poin atau barang yang lebih
          sedikit.
        </Notice>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          disabled={short}
          aria-busy={busy === "pay"}
          onClick={() => void run("pay")}
        >
          {busy === "pay"
            ? "Memproses pembayaran"
            : `Bayar ${formatMoney(order.total, "IDR")} dari saldo`}
        </Button>
        <Button
          size="lg"
          variant="outline"
          aria-busy={busy === "cancel"}
          onClick={() => void run("cancel")}
        >
          {busy === "cancel" ? "Membatalkan" : "Batalkan pesanan"}
        </Button>
      </div>
    </div>
  );
}
