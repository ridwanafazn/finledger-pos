"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { useHasRole } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { digits, EMPTY_LINE, lineProblem, send, TRANSFER_LABEL, type Line } from "@/lib/supply";
import type { LocationResponse, TransferResponse } from "@/types/api";
import { DetailDialog, Facts, Filter, Goods, Lines, PlaceHeading, RowButton } from "./parts";

type Side = "DC" | "STORE" | "CENTRAL";

const VIEWS: Record<Side, Record<string, string>> = {
  DC: {
    REQUESTED: "Perlu dikirim",
    IN_TRANSIT: "Di jalan",
    "RECEIVED,CANCELLED": "Sudah selesai",
  },
  STORE: {
    IN_TRANSIT: "Sedang menuju toko",
    REQUESTED: "Belum dikirim gudang",
    "RECEIVED,CANCELLED": "Sudah selesai",
  },
  CENTRAL: {
    "REQUESTED,IN_TRANSIT": "Yang masih berjalan",
    REQUESTED: "Menunggu dikirim",
    IN_TRANSIT: "Di jalan",
    "RECEIVED,CANCELLED": "Sudah selesai",
  },
};

/** The DC sends; the head office asks for a delivery and follows it. */
export function ShipmentsPage() {
  const central = useHasRole("PROCUREMENT", "ADMIN");
  return (
    <AdminPage
      title="Pengiriman ke toko"
      intro="Batch yang paling cepat kedaluwarsa berangkat lebih dulu. Stok gudang berkurang saat truk berangkat."
      className="max-w-4xl"
      roles={["DC_STAFF", "PROCUREMENT"]}
    >
      {central ? (
        <Transfers side="CENTRAL" />
      ) : (
        <PlacePicker label="Pilih gudang" everywhere={[]} roles={["DC_STAFF"]} type="DC">
          {(place) => <Transfers key={place.id} side="DC" place={place} />}
        </PlacePicker>
      )}
    </AdminPage>
  );
}

export function StoreReceivingPage() {
  return (
    <AdminPage
      title="Barang datang"
      intro="Hitung isi truk dari gudang sebelum masuk rak. Stok toko bertambah sebanyak yang Anda terima."
      className="max-w-4xl"
      roles={["STORE_STAFF"]}
    >
      <PlacePicker
        label="Pilih toko"
        everywhere={["ADMIN"]}
        roles={["STORE_STAFF"]}
        type="STORE"
      >
        {(place, change) => (
          <Transfers key={place.id} side="STORE" place={place} onChange={change} />
        )}
      </PlacePicker>
    </AdminPage>
  );
}

function Transfers({
  side,
  place,
  onChange,
}: {
  side: Side;
  place?: LocationResponse;
  onChange?: () => void;
}) {
  const [status, setStatus] = useState(Object.keys(VIEWS[side])[0]);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const { data, error, reload } = usePage<TransferResponse>(
    `/stock-transfers?${toQuery({
      fromId: side === "DC" ? place?.id : undefined,
      toId: side === "STORE" ? place?.id : undefined,
      status,
      page,
      size: 12,
    })}`,
  );

  function done(message: string) {
    setOpen(null);
    setAsking(false);
    setSaved(message);
    reload();
  }

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading
        title={place?.name ?? "Semua pengiriman"}
        detail={data ? `${formatNumber(data.page.totalElements)} pengiriman` : "Memuat"}
      >
        {onChange ? (
          <Button variant="outline" onClick={onChange}>
            Ganti toko
          </Button>
        ) : null}
        <Filter
          id="transfer-status"
          value={status}
          options={VIEWS[side]}
          onChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        />
        {side === "CENTRAL" ? (
          <Button
            aria-haspopup="dialog"
            onClick={() => {
              setSaved(null);
              setAsking(true);
            }}
          >
            <Plus aria-hidden="true" />
            Minta pengiriman
          </Button>
        ) : null}
      </PlaceHeading>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved}
        </Notice>
      ) : null}
      <PagedList
        name="pengiriman"
        data={data}
        error={error}
        empty="Tidak ada pengiriman dengan status ini."
        onRetry={reload}
        onPage={setPage}
      >
        {(transfer) => (
          <RowButton
            title={side === "STORE" ? `Dari ${transfer.fromName}` : `Ke ${transfer.toName}`}
            detail={`${transfer.transferNumber}, ${formatDateTime(transfer.createdAt)}`}
            value={TRANSFER_LABEL[transfer.status]}
            note={`${formatNumber(transfer.items.length)} jenis barang`}
            onClick={() => {
              setSaved(null);
              setOpen(transfer.id);
            }}
          />
        )}
      </PagedList>
      {open ? (
        <TransferDialog
          id={open}
          side={side}
          onDone={done}
          onClose={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
      {asking ? <AskDialog onDone={done} onClose={() => setAsking(false)} /> : null}
    </section>
  );
}

function TransferDialog({
  id,
  side,
  onDone,
  onClose,
}: {
  id: string;
  side: Side;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { data: transfer, error: loadError } = useGet<TransferResponse>(
    `/stock-transfers/${id}`,
  );
  const { busy, error, run } = useAction();
  const admin = useHasRole("ADMIN");
  const [confirming, setConfirming] = useState(false);

  if (transfer && transfer.status === "REQUESTED" && (side === "DC" || (admin && !confirming && side === "CENTRAL"))) {
    return (
      <DispatchDialog
        transfer={transfer}
        onCancel={side === "CENTRAL" ? () => setConfirming(true) : undefined}
        onDone={onDone}
        onClose={onClose}
      />
    );
  }
  if (transfer && transfer.status === "IN_TRANSIT" && side === "STORE") {
    return <ArrivalDialog transfer={transfer} onDone={onDone} onClose={onClose} />;
  }

  return (
    <DetailDialog
      title={transfer?.transferNumber ?? "Pengiriman"}
      busy={busy}
      error={error}
      loadError={loadError}
      loading={!transfer}
      onClose={onClose}
      footer={
        transfer?.status === "REQUESTED" && side === "CENTRAL" ? (
          confirming ? (
            <>
              <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                Kembali
              </Button>
              <Button
                autoFocus
                aria-busy={busy}
                onClick={() =>
                  void run(async () => {
                    await send(`/stock-transfers/${id}/cancel`);
                    onDone(`Permintaan ${transfer.transferNumber} dibatalkan.`);
                  })
                }
              >
                {busy ? "Menyimpan" : "Ya, batalkan"}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Batalkan permintaan
            </Button>
          )
        ) : null
      }
    >
      {transfer ? <TransferFacts transfer={transfer} /> : null}
    </DetailDialog>
  );
}

function TransferFacts({ transfer }: { transfer: TransferResponse }) {
  return (
    <>
      <Facts
        rows={[
          ["Status", TRANSFER_LABEL[transfer.status]],
          ["Dari", transfer.fromName],
          ["Ke", transfer.toName],
          [
            "Dikirim",
            transfer.dispatchedAt &&
              `${formatDateTime(transfer.dispatchedAt)}, ${transfer.dispatchedBy}`,
          ],
          [
            "Diterima",
            transfer.receivedAt &&
              `${formatDateTime(transfer.receivedAt)}, ${transfer.receivedBy}`,
          ],
          ["Catatan", transfer.note],
        ]}
      />
      {transfer.loads.length ? (
        <Goods
          title="Isi truk"
          rows={transfer.loads.map((load) => ({
            key: String(load.lineNo),
            name: load.name,
            detail: batchText(load),
            value:
              load.received === null
                ? formatNumber(load.quantity)
                : `${formatNumber(load.received)} dari ${formatNumber(load.quantity)}`,
          }))}
        />
      ) : (
        <Goods
          title="Barang yang diminta"
          rows={transfer.items.map((item) => ({
            key: item.sku,
            name: item.name,
            detail: item.sku,
            value: formatNumber(item.quantity),
          }))}
        />
      )}
    </>
  );
}

const batchText = (load: { lotCode: string | null; expiresOn: string | null }) =>
  load.lotCode
    ? `Batch ${load.lotCode}${load.expiresOn ? `, kedaluwarsa ${formatDate(load.expiresOn)}` : ""}`
    : "Batch tidak diketahui";

/** One row per product with the amount to fill in. */
function Amounts({
  rows,
  values,
  onChange,
}: {
  rows: Array<{ key: string; name: string; detail: string; label: string }>;
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <ul className="border-t border-border">
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex items-center justify-between gap-4 border-b border-border py-2.5"
        >
          <span className="min-w-0">
            <span className="block break-words font-semibold">{row.name}</span>
            <span className="block break-words text-xs">{row.detail}</span>
          </span>
          <Input
            aria-label={row.label}
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={values[row.key]}
            onChange={(event) => onChange(row.key, digits(event.target.value))}
            className="w-24 shrink-0 text-right tabular-nums"
          />
        </li>
      ))}
    </ul>
  );
}

function DispatchDialog({
  transfer,
  onCancel,
  onDone,
  onClose,
}: {
  transfer: TransferResponse;
  onCancel?: () => void;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(transfer.items.map((item) => [item.sku, String(item.quantity)])),
  );
  const { busy, error, setError, run } = useAction();

  async function save() {
    const items = transfer.items
      .map(({ sku }) => ({ sku, quantity: Number(values[sku]) }))
      .filter(({ quantity }) => quantity > 0);
    if (!items.length) {
      setError("Isi jumlah yang dikirim, paling tidak satu barang.");
      return;
    }
    await run(async () => {
      await send(`/stock-transfers/${transfer.id}/dispatch`, { items });
      onDone(`${transfer.transferNumber} berangkat ke ${transfer.toName}.`);
    });
  }

  return (
    <FormDialog
      title={`Kirim ke ${transfer.toName}`}
      error={error}
      busy={busy}
      submit="Berangkatkan"
      onSubmit={save}
      onClose={onClose}
    >
      <p className="text-sm text-ink-700">
        {transfer.transferNumber} dari {transfer.fromName}. Kurangi jumlahnya bila
        stok gudang tidak cukup; sisanya tidak ikut dikirim.
      </p>
      {transfer.note ? <p className="text-sm">Catatan: {transfer.note}</p> : null}
      <Amounts
        rows={transfer.items.map((item) => ({
          key: item.sku,
          name: item.name,
          detail: `Diminta ${formatNumber(item.quantity)}`,
          label: `Dikirim, ${item.name}`,
        }))}
        values={values}
        onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
      />
      {onCancel ? (
        <Button type="button" variant="outline" onClick={onCancel}>
          Batalkan permintaan ini
        </Button>
      ) : null}
    </FormDialog>
  );
}

function ArrivalDialog({
  transfer,
  onDone,
  onClose,
}: {
  transfer: TransferResponse;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(transfer.loads.map((load) => [String(load.lineNo), ""])),
  );
  const { busy, error, setError, run } = useAction();
  const missing = transfer.loads.reduce(
    (sum, load) => sum + load.quantity - Number(values[load.lineNo] || load.quantity),
    0,
  );

  async function save() {
    if (transfer.loads.some((load) => values[load.lineNo] === "")) {
      setError("Isi hitungan setiap baris. Tulis 0 bila barangnya tidak ada.");
      return;
    }
    const over = transfer.loads.find((load) => Number(values[load.lineNo]) > load.quantity);
    if (over) {
      setError(`${over.name} hanya dikirim ${formatNumber(over.quantity)}. Hitung lagi.`);
      return;
    }
    await run(async () => {
      await send(`/stock-transfers/${transfer.id}/receive`, {
        loads: transfer.loads.map(({ lineNo }) => ({
          lineNo,
          received: Number(values[lineNo]),
        })),
      });
      onDone(`${transfer.transferNumber} sudah diterima dan stok toko bertambah.`);
    });
  }

  return (
    <FormDialog
      title={`Terima ${transfer.transferNumber}`}
      error={error}
      busy={busy}
      submit="Terima barang"
      onSubmit={save}
      onClose={onClose}
    >
      <p className="text-sm text-ink-700">
        Dari {transfer.fromName}. Tulis jumlah yang benar-benar Anda hitung.
      </p>
      <Amounts
        rows={transfer.loads.map((load) => ({
          key: String(load.lineNo),
          name: load.name,
          detail: `Dikirim ${formatNumber(load.quantity)}. ${batchText(load)}`,
          label: `Diterima, ${load.name}, ${batchText(load)}`,
        }))}
        values={values}
        onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
      />
      {missing > 0 ? (
        <p role="status" className="text-sm font-semibold">
          Kurang {formatNumber(missing)} barang. Selisihnya tercatat di pengiriman ini.
        </p>
      ) : null}
    </FormDialog>
  );
}

function AskDialog({
  onDone,
  onClose,
}: {
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const { data: places, error: loadError } = useGet<LocationResponse[]>("/locations");
  const [key] = useState(newIdempotencyKey);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([EMPTY_LINE]);
  const [problem, setProblem] = useState<string>();
  const { busy, error, run } = useAction();
  const of = (type: string) => places?.filter((place) => place.type === type) ?? [];
  const fromId = from || of("DC")[0]?.id;
  const toId = to || of("STORE")[0]?.id;

  async function save() {
    const invalid = lineProblem(lines);
    setProblem(invalid);
    if (invalid) return;
    await run(async () => {
      const made = await send<TransferResponse>(
        "/stock-transfers",
        {
          fromId,
          toId,
          note: note.trim(),
          items: lines.map((line) => ({
            sku: line.sku.trim(),
            quantity: Number(line.quantity),
          })),
        },
        { key },
      );
      onDone(`Permintaan ${made.transferNumber} sudah masuk ke ${made.fromName}.`);
    });
  }

  return (
    <FormDialog
      title="Minta pengiriman"
      error={
        error ??
        (loadError
          ? `Daftar lokasi tidak dapat dimuat. ${loadError.detail ?? loadError.title}`
          : undefined)
      }
      busy={busy}
      submit="Kirim permintaan"
      onSubmit={save}
      onClose={onClose}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="transfer-from" label="Dari gudang">
          {(props) => (
            <Select
              {...props}
              value={fromId ?? ""}
              onChange={(event) => setFrom(event.target.value)}
            >
              {of("DC").map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="transfer-to" label="Ke toko">
          {(props) => (
            <Select
              {...props}
              value={toId ?? ""}
              onChange={(event) => setTo(event.target.value)}
            >
              {of("STORE").map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}, {place.city}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Lines lines={lines} error={problem} onChange={setLines} />
      <Field id="transfer-note" label="Catatan" optional>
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
