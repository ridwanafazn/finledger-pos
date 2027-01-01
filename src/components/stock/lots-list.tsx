"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { useAction } from "@/hooks/use-action";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { useHasRole } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatNumber } from "@/lib/format";
import { send } from "@/lib/supply";
import type { LocationResponse, LotStockResponse, QuarantineResponse } from "@/types/api";

const STATUS = { ACTIVE: "Dijual", EXPIRED: "Kedaluwarsa", RECALLED: "Ditarik" };

/** What is left of each batch, the first to expire on top. */
export function LotsList({ place }: { place: LocationResponse }) {
  const [text, setText] = useState("");
  const [soon, setSoon] = useState(false);
  const [page, setPage] = useState(0);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<LotStockResponse>(
    `/stock/lots?${toQuery({ locationId: place.id, q, expiringDays: soon ? 30 : undefined, page, size: 12 })}`,
  );
  return (
    <>
      <div role="search" className="mt-5 grid gap-2">
        <SearchField
          id="lot-search"
          label="Nama, SKU, atau kode batch"
          value={text}
          onChange={(value) => {
            setText(value);
            setPage(0);
          }}
        />
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-ink-900"
            checked={soon}
            onChange={(event) => {
              setSoon(event.target.checked);
              setPage(0);
            }}
          />
          Hanya yang kedaluwarsa dalam 30 hari
        </label>
      </div>
      <PagedList
        name="batch"
        data={data && { ...data, content: data.content.map((lot) => ({ ...lot, id: lot.lotId })) }}
        error={error}
        empty={
          q || soon
            ? "Tidak ada batch yang cocok."
            : "Belum ada batch di sini. Batch tercatat untuk barang yang datang dari supplier."
        }
        onRetry={reload}
        onPage={setPage}
      >
        {(lot) => (
          <div className="flex min-h-16 items-center justify-between gap-4 px-3 py-2.5">
            <span className="min-w-0">
              <span className="block break-words font-semibold">{lot.name}</span>
              <span className="block break-words text-xs">
                Batch {lot.lotCode}
                {lot.expiresOn ? `, kedaluwarsa ${formatDate(lot.expiresOn)}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-xl font-bold leading-tight tabular-nums">
                {formatNumber(lot.onHand)}
              </span>
              <span className="block text-xs">{STATUS[lot.status]}</span>
            </span>
          </div>
        )}
      </PagedList>
    </>
  );
}

/** Recalled or expired goods staff still have to take off the shelf. */
export function QuarantineList({ place }: { place: LocationResponse }) {
  const [page, setPage] = useState(0);
  const { data, error, reload } = usePage<QuarantineResponse>(
    `/stock/quarantine?${toQuery({ locationId: place.id, open: "true", page, size: 12 })}`,
  );
  return (
    <PagedList
      name="barang yang harus diambil"
      data={data && { ...data, content: data.content.map((item) => ({ ...item, id: `${item.lotId}${item.quantity}` })) }}
      error={error}
      empty="Tidak ada yang harus diambil dari rak."
      onRetry={reload}
      onPage={setPage}
    >
      {(item) => <Quarantined item={item} onDone={reload} />}
    </PagedList>
  );
}

function Quarantined({ item, onDone }: { item: QuarantineResponse; onDone: () => void }) {
  const staff = useHasRole("STORE_STAFF", "DC_STAFF", "ADMIN");
  const { busy, error, run } = useAction();
  return (
    <div className="grid gap-3 px-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="break-words text-lg font-bold">
          {formatNumber(item.quantity)} × {item.name}
        </p>
        <p className="break-words">
          Batch {item.lotCode}
          {item.expiresOn ? `, kedaluwarsa ${formatDate(item.expiresOn)}` : ""}
        </p>
        <p className="text-sm text-ink-700">
          {item.reason === "RECALL" ? "Ditarik pusat" : "Lewat tanggal kedaluwarsa"}. Sudah
          tidak dihitung sebagai stok.
        </p>
      </div>
      {staff ? (
        <Button
          aria-busy={busy}
          aria-label={`Sudah diambil dari rak, ${item.name}`}
          onClick={() =>
            void run(() =>
              send("/stock/quarantine/removed", {
                locationId: item.locationId,
                lotId: item.lotId,
                quantity: item.quantity,
              }),
            ).then(onDone)
          }
        >
          {busy ? "Menyimpan" : "Sudah diambil dari rak"}
        </Button>
      ) : null}
      {error ? (
        <Notice tone="danger" className="sm:col-span-2">
          {error}
        </Notice>
      ) : null}
    </div>
  );
}
