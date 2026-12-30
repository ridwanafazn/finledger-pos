"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { usePage } from "@/hooks/use-page";
import { toApiProblem } from "@/lib/api";
import { toQuery } from "@/lib/catalog";
import { formatDateTime, formatNumber } from "@/lib/format";
import { advanceOrder, nextStepLabel, orderLabel } from "@/lib/orders";
import type { LocationResponse, OrderResponse } from "@/types/api";

const STAFF = ["STORE_STAFF"];
const VIEWS = {
  "PAID,PREPARING,READY,OUT_FOR_DELIVERY": "Perlu dikerjakan",
  PAID: "Baru dibayar",
  READY: "Siap diserahkan",
  "COMPLETED,REFUNDED": "Selesai",
};

export function StoreOrdersPage() {
  return (
    <AdminPage
      title="Pesanan toko"
      intro="Yang paling lama menunggu tampil lebih dulu. Stok berkurang saat barang diserahkan."
      className="max-w-4xl"
      roles={STAFF}
    >
      <PlacePicker
        label="Pilih toko"
        everywhere={["ADMIN"]}
        roles={STAFF}
        type="STORE"
      >
        {(place, change) => (
          <Orders key={place.id} place={place} onChange={change} />
        )}
      </PlacePicker>
    </AdminPage>
  );
}

function Orders({
  place,
  onChange,
}: {
  place: LocationResponse;
  onChange?: () => void;
}) {
  const [status, setStatus] = useState(Object.keys(VIEWS)[0]);
  const [page, setPage] = useState(0);
  const { data, error, reload } = usePage<OrderResponse>(
    `/store-orders?${toQuery({ locationId: place.id, status, page, size: 12 })}`,
    15_000,
  );

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h2 id="place-heading" className="text-xl font-bold">
            {place.name}
          </h2>
          <p role="status" className="text-sm tabular-nums text-ink-700">
            {data ? `${formatNumber(data.page.totalElements)} pesanan` : "Memuat"}
          </p>
        </div>
        {onChange ? (
          <Button variant="outline" onClick={onChange}>
            Ganti toko
          </Button>
        ) : null}
        <div className="grid w-full gap-1.5 sm:w-56">
          <Label htmlFor="order-status">Tampilkan</Label>
          <Select
            id="order-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            {Object.entries(VIEWS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <PagedList
        name="pesanan"
        data={data}
        error={error}
        empty={
          status.startsWith("PAID,")
            ? "Semua pesanan sudah diserahkan. Yang baru muncul sendiri di sini."
            : "Tidak ada pesanan dengan status ini."
        }
        onRetry={reload}
        onPage={setPage}
      >
        {(order) => <Row order={order} onMoved={reload} />}
      </PagedList>
    </section>
  );
}

function Row({ order, onMoved }: { order: OrderResponse; onMoved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = nextStepLabel(order);
  const delivery = order.fulfillment === "DELIVERY";
  const waiting = order.refunds.some((refund) => refund.status === "REQUESTED");

  async function advance() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await advanceOrder(order);
    } catch (caught) {
      const { detail, title } = toApiProblem(caught);
      setError(detail ?? title);
    } finally {
      // The step may have worked even when its answer was lost.
      onMoved();
      setBusy(false);
    }
  }

  return (
    <article
      aria-label={`Pesanan ${order.orderNumber}`}
      className="grid gap-x-6 gap-y-3 px-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-3"
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-lg font-bold tabular-nums">
            {order.orderNumber}
          </span>
          <span className="font-semibold">{orderLabel(order)}</span>
        </p>
        <p className="break-words text-sm text-ink-700">
          {order.ownerId}, {formatDateTime(order.createdAt)}
        </p>
        <ul className="mt-2">
          {order.items
            .filter((item) => item.quantity > item.refundedQuantity)
            .map((item) => (
              <li key={item.id} className="break-words">
                <span className="font-bold tabular-nums">
                  {item.quantity - item.refundedQuantity}
                </span>{" "}
                × {item.name}
              </li>
            ))}
        </ul>
        <p className="mt-2 break-words text-sm">
          {delivery ? `Antar ke ${order.deliveryAddress}` : "Diambil pembeli"}
        </p>
        {waiting ? (
          <p className="mt-1 text-sm font-semibold">
            Pembeli mengajukan pengembalian. Tunggu keputusan admin.
          </p>
        ) : null}
      </div>
      {next ? (
        <Button
          size="lg"
          className="self-start"
          aria-busy={busy}
          aria-label={`${next}, ${order.orderNumber}`}
          onClick={() => void advance()}
        >
          {busy ? "Menyimpan" : next}
        </Button>
      ) : null}
      {error ? (
        <Notice tone="danger" className="sm:col-span-2">
          {error}
        </Notice>
      ) : null}
    </article>
  );
}
