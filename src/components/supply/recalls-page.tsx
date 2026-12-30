"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { useAction } from "@/hooks/use-action";
import { useDebounced } from "@/hooks/use-debounced";
import { useGet, usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { onePage, send } from "@/lib/supply";
import type { LotResponse, LotTraceResponse, RecallResponse } from "@/types/api";
import { DetailDialog, Facts, Goods, RowButton } from "./parts";

export function RecallsPage() {
  return (
    <AdminPage
      title="Lacak dan tarik batch"
      intro="Cari kode batch untuk melihat ke mana saja barangnya pergi, lalu tarik dari semua lokasi bila bermasalah."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <Batches />
    </AdminPage>
  );
}

const dateText = (expiresOn: string | null) =>
  expiresOn ? `kedaluwarsa ${formatDate(expiresOn)}` : "tanpa tanggal kedaluwarsa";

function Batches() {
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const q = useDebounced(text.trim());
  const found = useGet<LotResponse[]>(q ? `/lots?${toQuery({ q })}` : null);
  const recalls = usePage<RecallResponse>(`/recalls?${toQuery({ page, size: 12 })}`);

  return (
    <>
      <div role="search" className="mt-5">
        <SearchField
          id="lot-search"
          label="Kode batch, SKU, atau nama barang"
          value={text}
          onChange={setText}
        />
      </div>
      {q ? (
        <PagedList
          name="batch"
          data={onePage(found.data)}
          error={found.error}
          empty="Tidak ada batch yang cocok. Batch tercatat saat gudang menerima barang."
          onRetry={found.reload}
          onPage={() => undefined}
        >
          {(lot) => (
            <RowButton
              title={lot.name}
              detail={`Batch ${lot.lotCode}, ${dateText(lot.expiresOn)}`}
              value={lot.blocked ? "Tidak dijual" : "Dijual"}
              onClick={() => setOpen(lot.id)}
            />
          )}
        </PagedList>
      ) : null}

      <h2 className="mt-8 text-xl font-bold">Penarikan</h2>
      <PagedList
        name="penarikan"
        data={recalls.data}
        error={recalls.error}
        empty="Belum ada batch yang ditarik."
        onRetry={recalls.reload}
        onPage={setPage}
      >
        {(recall) => (
          <RowButton
            title={recall.name}
            detail={`${recall.recallNumber}, batch ${recall.lotCode}. ${recall.reason}`}
            value={
              recall.cleared === recall.places && recall.onShelf === 0
                ? "Semua rak bersih"
                : `${formatNumber(recall.cleared)} dari ${formatNumber(recall.places)} lokasi bersih`
            }
            note={`${formatNumber(recall.quarantined)} barang ditarik`}
            onClick={() => setOpen(recall.lotId)}
          />
        )}
      </PagedList>
      {open ? (
        <TraceDialog
          id={open}
          onRecalled={() => {
            recalls.reload();
            found.reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function TraceDialog({
  id,
  onRecalled,
  onClose,
}: {
  id: string;
  onRecalled: () => void;
  onClose: () => void;
}) {
  const { data: trace, error: loadError, reload } = useGet<LotTraceResponse>(
    `/lots/${id}/trace`,
  );
  const { busy, error, setError, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");

  async function recall() {
    if (!reason.trim()) {
      setError("Tulis alasan penarikannya.");
      document.getElementById("recall-reason")?.focus();
      return;
    }
    if (await run(() => send("/recalls", { lotId: id, reason: reason.trim() }))) {
      setAsking(false);
    }
    reload();
    onRecalled();
  }

  return (
    <DetailDialog
      title={trace ? `Batch ${trace.lotCode}` : "Batch"}
      busy={busy}
      error={error}
      loadError={loadError}
      loading={!trace}
      onClose={onClose}
      footer={
        !trace || trace.recall ? null : asking ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              Kembali
            </Button>
            <Button aria-busy={busy} onClick={() => void recall()}>
              {busy ? "Menarik" : "Tarik dari semua lokasi"}
            </Button>
          </>
        ) : (
          <Button variant="outline" size="lg" onClick={() => setAsking(true)}>
            Tarik batch ini
          </Button>
        )
      }
    >
      {trace ? (
        <>
          {trace.recall ? (
            <Notice tone="danger">
              <p className="font-semibold">Batch ini sudah ditarik</p>
              <p>
                {trace.recall.reason}. {formatDateTime(trace.recall.createdAt)}, oleh{" "}
                {trace.recall.createdBy}.
                {trace.recall.onShelf
                  ? ` ${formatNumber(trace.recall.onShelf)} barang masih tertahan di pesanan dan tidak bisa diserahkan.`
                  : ""}
              </p>
            </Notice>
          ) : null}
          {asking ? (
            <div className="grid gap-1.5">
              <p className="font-semibold">
                Penarikan tidak bisa dibatalkan. Semua barang batch ini langsung
                berhenti dijual dan dikirim.
              </p>
              <Label htmlFor="recall-reason">Alasan</Label>
              <Input
                id="recall-reason"
                autoFocus
                maxLength={255}
                autoComplete="off"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          ) : null}
          <Facts
            rows={[
              ["Barang", trace.name],
              ["Kedaluwarsa", trace.expiresOn && formatDate(trace.expiresOn)],
              ["Diterima dari supplier", formatNumber(trace.received)],
              ["Dibawa pembeli", formatNumber(trace.sold)],
            ]}
          />
          {trace.places.length ? (
            <Goods
              title="Ada di"
              rows={trace.places.map((place) => ({
                key: place.locationId,
                name: place.name,
                detail: place.quarantined
                  ? place.removed
                    ? `${formatNumber(place.quarantined)} sudah diambil dari rak`
                    : `${formatNumber(place.quarantined)} menunggu diambil dari rak`
                  : undefined,
                value: formatNumber(place.onHand),
              }))}
            />
          ) : null}
          {trace.moving.length ? (
            <Goods
              title="Di jalan"
              rows={trace.moving.map((move) => ({
                key: move.transferId,
                name: `${move.from} ke ${move.to}`,
                detail: move.transferNumber,
                value: formatNumber(move.quantity),
              }))}
            />
          ) : null}
          {trace.sales.length ? (
            <Goods
              title="Pesanan yang membawanya"
              rows={trace.sales.map((sale) => ({
                key: sale.orderId,
                name: sale.orderNumber,
                detail: sale.store,
                value: formatNumber(sale.quantity),
              }))}
            />
          ) : null}
        </>
      ) : null}
    </DetailDialog>
  );
}
