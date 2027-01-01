"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { EMPTY_LINE, lineProblem, PO_LABEL, send, type Line } from "@/lib/supply";
import type {
  LocationResponse,
  PageResponse,
  PurchaseOrderResponse,
  SupplierResponse,
} from "@/types/api";
import { DetailDialog, Facts, Filter, Goods, Lines, RowButton } from "./parts";

const VIEWS = {
  "DRAFT,ORDERED,PARTIALLY_RECEIVED": "Yang masih berjalan",
  DRAFT: PO_LABEL.DRAFT,
  "ORDERED,PARTIALLY_RECEIVED": "Menunggu barang datang",
  "RECEIVED,CLOSED,CANCELLED": "Yang sudah selesai",
};

export function PurchaseOrdersPage() {
  return (
    <AdminPage
      title="Pembelian"
      intro="Pesanan ke supplier. Stok gudang baru bertambah saat petugasnya menerima barang."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <PurchaseOrders />
    </AdminPage>
  );
}

function PurchaseOrders() {
  const [status, setStatus] = useState(Object.keys(VIEWS)[0]);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<PurchaseOrderResponse | "new" | null>(null);
  const { data, error, reload } = usePage<PurchaseOrderResponse>(
    `/purchase-orders?${toQuery({ status, page, size: 12 })}`,
  );

  return (
    <>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <Filter
          id="po-status"
          value={status}
          options={VIEWS}
          onChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        />
        <Button aria-haspopup="dialog" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" />
          Buat pesanan
        </Button>
      </div>
      <PagedList
        name="pembelian"
        data={data}
        error={error}
        empty="Tidak ada pesanan pembelian dengan status ini."
        onRetry={reload}
        onPage={setPage}
      >
        {(order) => (
          <RowButton
            title={order.supplierName}
            detail={`${order.poNumber}, ke ${order.dcName}`}
            value={PO_LABEL[order.status]}
            note={formatMoney(order.total ?? 0, "IDR")}
            onClick={() => setOpen(order.id)}
          />
        )}
      </PagedList>
      {open ? (
        <OrderDialog
          id={open}
          onEdit={(order) => {
            setOpen(null);
            setEditing(order);
          }}
          onChanged={reload}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {editing ? (
        <DraftDialog
          order={editing === "new" ? undefined : editing}
          onSaved={(order) => {
            setEditing(null);
            setOpen(order.id);
            reload();
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

const STEPS = {
  place: {
    label: "Sudah dipesan ke supplier",
    ask: "Setelah ini isinya tidak bisa diubah lagi. Lanjutkan?",
  },
  cancel: { label: "Batalkan pesanan", ask: "Batalkan pesanan ini?" },
  close: {
    label: "Tutup pesanan",
    ask: "Sisa barang yang belum datang tidak akan ditunggu lagi. Tutup pesanan ini?",
  },
};
type Step = keyof typeof STEPS;

function OrderDialog({
  id,
  onEdit,
  onChanged,
  onClose,
}: {
  id: string;
  onEdit: (order: PurchaseOrderResponse) => void;
  onChanged: () => void;
  onClose: () => void;
}) {
  const { data: order, error: loadError, reload } =
    useGet<PurchaseOrderResponse>(`/purchase-orders/${id}`);
  const [step, setStep] = useState<Step | null>(null);
  const { busy, error, run } = useAction();

  async function take(next: Step) {
    await run(() => send(`/purchase-orders/${id}/${next}`));
    setStep(null);
    // It may have worked even when its answer was lost.
    reload();
    onChanged();
  }

  const steps: Step[] =
    order?.status === "DRAFT"
      ? ["cancel", "place"]
      : order?.status === "ORDERED"
        ? ["cancel"]
        : order?.status === "PARTIALLY_RECEIVED"
          ? ["close"]
          : [];

  return (
    <DetailDialog
      title={order?.poNumber ?? "Pesanan pembelian"}
      busy={busy}
      error={error}
      loadError={loadError}
      loading={!order}
      onClose={onClose}
      footer={
        order && step ? (
          <>
            <p id="confirm" className="font-semibold sm:col-span-full">
              {STEPS[step].ask}
            </p>
            <Button variant="outline" disabled={busy} onClick={() => setStep(null)}>
              Kembali
            </Button>
            <Button
              autoFocus
              aria-busy={busy}
              aria-describedby="confirm"
              onClick={() => void take(step)}
            >
              {busy ? "Menyimpan" : STEPS[step].label}
            </Button>
          </>
        ) : order && steps.length ? (
          <>
            {order.status === "DRAFT" ? (
              <Button variant="outline" onClick={() => onEdit(order)}>
                Ubah isi
              </Button>
            ) : null}
            {steps.map((next) => (
              <Button
                key={next}
                variant={next === "place" ? "default" : "outline"}
                onClick={() => setStep(next)}
              >
                {STEPS[next].label}
              </Button>
            ))}
          </>
        ) : null
      }
    >
      {order ? <OrderFacts order={order} /> : null}
    </DetailDialog>
  );
}

export function OrderFacts({ order }: { order: PurchaseOrderResponse }) {
  return (
    <>
      <Facts
        rows={[
          ["Status", PO_LABEL[order.status]],
          ["Supplier", order.supplierName],
          ["Dikirim ke", order.dcName],
          ["Perkiraan tiba", order.expectedOn && formatDate(order.expectedOn)],
          ["Total", order.total === null ? null : formatMoney(order.total, "IDR")],
          ["Catatan", order.note],
        ]}
      />
      <Goods
        title="Barang"
        rows={order.items.map((item) => ({
          key: item.sku,
          name: item.name,
          detail:
            item.unitCost === null
              ? item.sku
              : item.unitCost
                ? `${formatMoney(item.unitCost, "IDR")} per satuan`
                : "Harga beli belum diisi",
          value:
            order.status === "DRAFT"
              ? formatNumber(item.quantity)
              : `${formatNumber(item.received)} dari ${formatNumber(item.quantity)}`,
        }))}
      />
      {order.receipts.map((receipt) => (
        <Goods
          key={receipt.id}
          title={receipt.receiptNumber}
          rows={[
            {
              key: "who",
              name: `Diterima ${receipt.receivedBy}`,
              detail: formatDateTime(receipt.createdAt),
              value: receipt.deliveryNote ?? "",
            },
            ...receipt.lines.map((line, index) => ({
              key: String(index),
              name: line.sku,
              detail: [
                line.lotCode && `Batch ${line.lotCode}`,
                line.expiresOn && `kedaluwarsa ${formatDate(line.expiresOn)}`,
                line.rejected > 0 &&
                  `${formatNumber(line.rejected)} ditolak: ${line.rejectReason}`,
              ]
                .filter(Boolean)
                .join(", "),
              value: `+${formatNumber(line.accepted)}`,
            })),
          ]}
        />
      ))}
    </>
  );
}

function DraftDialog({
  order,
  onSaved,
  onClose,
}: {
  order?: PurchaseOrderResponse;
  onSaved: (order: PurchaseOrderResponse) => void;
  onClose: () => void;
}) {
  const suppliers = useGet<SupplierResponse[]>(
    order ? null : "/suppliers?activeOnly=true",
  );
  const dcs = useGet<PageResponse<LocationResponse>>(
    order ? null : "/locations/search?type=DC&status=ACTIVE&size=100",
  );
  const [key] = useState(newIdempotencyKey);
  const [supplierId, setSupplierId] = useState("");
  const [dcId, setDcId] = useState("");
  const [expectedOn, setExpectedOn] = useState(order?.expectedOn ?? "");
  const [note, setNote] = useState(order?.note ?? "");
  const [lines, setLines] = useState<Line[]>(
    order?.items.map((item) => ({
      sku: item.sku,
      quantity: String(item.quantity),
      cost: item.unitCost ? String(item.unitCost) : "",
    })) ?? [EMPTY_LINE],
  );
  const [problem, setProblem] = useState<string>();
  const { busy, error, run } = useAction();
  const supplier = supplierId || suppliers.data?.[0]?.id;
  const dc = dcId || dcs.data?.content[0]?.id;
  const missing = suppliers.error ?? dcs.error;

  async function save() {
    const invalid = lineProblem(lines);
    setProblem(invalid);
    if (invalid) return;
    const body = {
      expectedOn: expectedOn || null,
      note: note.trim(),
      items: lines.map((line) => ({
        sku: line.sku.trim(),
        quantity: Number(line.quantity),
        unitCost: Number(line.cost),
      })),
    };
    await run(async () =>
      onSaved(
        order
          ? await send<PurchaseOrderResponse>(`/purchase-orders/${order.id}`, body, {
              method: "put",
            })
          : await send<PurchaseOrderResponse>(
              "/purchase-orders",
              { ...body, supplierId: supplier, dcId: dc },
              { key },
            ),
      ),
    );
  }

  return (
    <FormDialog
      title={order ? `Ubah ${order.poNumber}` : "Buat pesanan"}
      error={
        error ??
        (missing
          ? `Pilihan tidak dapat dimuat. ${missing.detail ?? missing.title}`
          : suppliers.data?.length === 0
            ? "Belum ada supplier aktif. Tambahkan dulu di halaman Supplier."
            : dcs.data?.content.length === 0
              ? "Belum ada pusat distribusi. Tambahkan dulu di halaman Toko dan gudang."
              : undefined)
      }
      busy={busy}
      submit="Simpan draf"
      onSubmit={save}
      onClose={onClose}
    >
      {order ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="po-supplier" label="Supplier">
            {(props) => (
              <Select
                {...props}
                value={supplier ?? ""}
                onChange={(event) => setSupplierId(event.target.value)}
              >
                {suppliers.data?.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="po-dc" label="Dikirim ke">
            {(props) => (
              <Select
                {...props}
                value={dc ?? ""}
                onChange={(event) => setDcId(event.target.value)}
              >
                {dcs.data?.content.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      )}
      <Lines lines={lines} costs error={problem} onChange={setLines} />
      <Field id="po-expected" label="Perkiraan tiba" optional>
        {(props) => (
          <Input
            {...props}
            type="date"
            value={expectedOn}
            onChange={(event) => setExpectedOn(event.target.value)}
          />
        )}
      </Field>
      <Field id="po-note" label="Catatan" optional>
        {(props) => (
          <Input
            {...props}
            maxLength={255}
            autoComplete="off"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
    </FormDialog>
  );
}
