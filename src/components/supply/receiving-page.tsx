"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { digits, PO_LABEL, send } from "@/lib/supply";
import type { LocationResponse, PurchaseOrderResponse } from "@/types/api";
import { DetailDialog, Filter, PlaceHeading, RowButton } from "./parts";
import { OrderFacts } from "./purchase-orders-page";

const STAFF = ["DC_STAFF"];
const VIEWS = {
  "ORDERED,PARTIALLY_RECEIVED": "Menunggu datang",
  "RECEIVED,CLOSED": "Sudah selesai",
};

export function ReceivingPage() {
  return (
    <AdminPage
      title="Penerimaan barang"
      intro="Cocokkan barang dari supplier dengan pesanannya, per batch. Yang rusak atau salah bisa ditolak."
      className="max-w-4xl"
      roles={STAFF}
    >
      <PlacePicker
        label="Pilih pusat distribusi"
        everywhere={["ADMIN"]}
        roles={STAFF}
        type="DC"
      >
        {(place, change) => (
          <Receiving key={place.id} place={place} onChange={change} />
        )}
      </PlacePicker>
    </AdminPage>
  );
}

function Receiving({
  place,
  onChange,
}: {
  place: LocationResponse;
  onChange?: () => void;
}) {
  const [status, setStatus] = useState(Object.keys(VIEWS)[0]);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [receiving, setReceiving] = useState<PurchaseOrderResponse | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const { data, error, reload } = usePage<PurchaseOrderResponse>(
    `/purchase-orders?${toQuery({ dcId: place.id, status, page, size: 12 })}`,
  );

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading
        title={place.name}
        detail={data ? `${formatNumber(data.page.totalElements)} pesanan` : "Memuat"}
      >
        {onChange ? (
          <Button variant="outline" onClick={onChange}>
            Ganti lokasi
          </Button>
        ) : null}
        <Filter
          id="receiving-status"
          value={status}
          options={VIEWS}
          onChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        />
      </PlaceHeading>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          Penerimaan {saved} sudah dicatat dan stoknya bertambah.
        </Notice>
      ) : null}
      <PagedList
        name="pesanan pembelian"
        data={data}
        error={error}
        empty="Tidak ada pesanan pembelian dengan status ini."
        onRetry={reload}
        onPage={setPage}
      >
        {(order) => (
          <RowButton
            title={order.supplierName}
            detail={order.poNumber}
            value={PO_LABEL[order.status]}
            note={order.expectedOn ? `Tiba ${formatDate(order.expectedOn)}` : undefined}
            onClick={() => {
              setSaved(null);
              setOpen(order.id);
            }}
          />
        )}
      </PagedList>
      {open ? (
        <OrderDialog
          id={open}
          onReceive={(order) => {
            setOpen(null);
            setReceiving(order);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {receiving ? (
        <ReceiptDialog
          order={receiving}
          onSaved={() => {
            setSaved(receiving.poNumber);
            setReceiving(null);
            reload();
          }}
          onClose={() => setReceiving(null)}
        />
      ) : null}
    </section>
  );
}

function OrderDialog({
  id,
  onReceive,
  onClose,
}: {
  id: string;
  onReceive: (order: PurchaseOrderResponse) => void;
  onClose: () => void;
}) {
  const { data: order, error } = useGet<PurchaseOrderResponse>(`/purchase-orders/${id}`);
  const open = order?.status === "ORDERED" || order?.status === "PARTIALLY_RECEIVED";
  return (
    <DetailDialog
      title={order?.poNumber ?? "Pesanan pembelian"}
      loadError={error}
      loading={!order}
      onClose={onClose}
      footer={
        order && open ? (
          <Button size="lg" onClick={() => onReceive(order)}>
            Terima barang
          </Button>
        ) : null
      }
    >
      {order ? <OrderFacts order={order} /> : null}
    </DetailDialog>
  );
}

interface Batch {
  sku: string;
  name: string;
  left: number;
  accepted: string;
  lotCode: string;
  expiresOn: string;
  rejected: string;
  rejectReason: string;
}

const batchOf = (item: PurchaseOrderResponse["items"][number]): Batch => ({
  sku: item.sku,
  name: item.name,
  left: item.quantity - item.received,
  accepted: "",
  lotCode: "",
  expiresOn: "",
  rejected: "",
  rejectReason: "",
});

function problemOf(batches: Batch[]): string | undefined {
  const used = batches.filter((batch) => Number(batch.accepted) || Number(batch.rejected));
  if (!used.length) return "Isi jumlah yang diterima atau ditolak.";
  for (const batch of used) {
    if (Number(batch.accepted) && !batch.lotCode.trim()) {
      return `Isi kode batch ${batch.name}. Kodenya tercetak di kemasan.`;
    }
    if (Number(batch.rejected) && !batch.rejectReason.trim()) {
      return `Isi alasan ${batch.name} ditolak.`;
    }
    const total = batches
      .filter(({ sku }) => sku === batch.sku)
      .reduce((sum, { accepted }) => sum + Number(accepted), 0);
    if (total > batch.left) {
      return `${batch.name} tinggal ${formatNumber(batch.left)} yang dipesan.`;
    }
  }
}

function ReceiptDialog({
  order,
  onSaved,
  onClose,
}: {
  order: PurchaseOrderResponse;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [key] = useState(newIdempotencyKey);
  const [note, setNote] = useState("");
  const [batches, setBatches] = useState(() =>
    order.items.filter((item) => item.quantity > item.received).map(batchOf),
  );
  const { busy, error, setError, run } = useAction();
  const set = (index: number, change: Partial<Batch>) =>
    setBatches((current) =>
      current.map((batch, i) => (i === index ? { ...batch, ...change } : batch)),
    );

  /** The same product can arrive with more than one date. */
  function split(index: number) {
    setBatches((current) => [
      ...current.slice(0, index + 1),
      { ...current[index], accepted: "", lotCode: "", expiresOn: "", rejected: "", rejectReason: "" },
      ...current.slice(index + 1),
    ]);
  }

  async function save() {
    const invalid = problemOf(batches);
    setError(invalid);
    if (invalid) return;
    await run(async () => {
      await send(
        `/purchase-orders/${order.id}/receipts`,
        {
          deliveryNote: note.trim(),
          lines: batches
            .filter((batch) => Number(batch.accepted) || Number(batch.rejected))
            .map((batch) => ({
              sku: batch.sku,
              lotCode: batch.lotCode.trim() || null,
              expiresOn: batch.expiresOn || null,
              accepted: Number(batch.accepted),
              rejected: Number(batch.rejected),
              rejectReason: batch.rejectReason.trim() || null,
            })),
        },
        { key },
      );
      onSaved();
    });
  }

  return (
    <FormDialog
      title={`Terima ${order.poNumber}`}
      error={error}
      busy={busy}
      submit="Catat penerimaan"
      onSubmit={save}
      onClose={onClose}
    >
      <p className="text-sm text-ink-700">
        Kosongkan barang yang belum datang; sisanya bisa diterima nanti.
      </p>
      <Field id="receipt-note" label="Nomor surat jalan" optional>
        {(props) => (
          <Input
            {...props}
            maxLength={64}
            autoComplete="off"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
      {batches.map((batch, index) => {
        const id = (name: string) => `receipt-${index}-${name}`;
        return (
          <fieldset key={index} className="grid gap-3 border-t border-border pt-4">
            <legend className="sr-only">
              {batch.name}, baris {index + 1}
            </legend>
            <p className="font-bold">
              {batch.name}
              <span className="block text-sm font-normal text-ink-700">
                Belum datang {formatNumber(batch.left)}
              </span>
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field id={id("accepted")} label="Diterima">
                {(props) => (
                  <Input
                    {...props}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={batch.accepted}
                    onChange={(event) =>
                      set(index, { accepted: digits(event.target.value) })
                    }
                  />
                )}
              </Field>
              <Field id={id("lot")} label="Kode batch">
                {(props) => (
                  <Input
                    {...props}
                    maxLength={64}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={batch.lotCode}
                    onChange={(event) =>
                      set(index, { lotCode: event.target.value.toUpperCase() })
                    }
                  />
                )}
              </Field>
              <Field id={id("expires")} label="Kedaluwarsa">
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={batch.expiresOn}
                    onChange={(event) => set(index, { expiresOn: event.target.value })}
                  />
                )}
              </Field>
              <Field id={id("rejected")} label="Ditolak">
                {(props) => (
                  <Input
                    {...props}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={6}
                    value={batch.rejected}
                    onChange={(event) =>
                      set(index, { rejected: digits(event.target.value) })
                    }
                  />
                )}
              </Field>
            </div>
            {Number(batch.rejected) ? (
              <Field id={id("reason")} label="Alasan ditolak">
                {(props) => (
                  <Input
                    {...props}
                    maxLength={255}
                    autoComplete="off"
                    value={batch.rejectReason}
                    onChange={(event) =>
                      set(index, { rejectReason: event.target.value })
                    }
                  />
                )}
              </Field>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="justify-self-start"
              onClick={() => split(index)}
            >
              Ada batch lain
            </Button>
          </fieldset>
        );
      })}
    </FormDialog>
  );
}
