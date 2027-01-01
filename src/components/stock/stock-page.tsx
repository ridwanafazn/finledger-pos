"use client";

import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { TYPE_LABEL } from "@/lib/locations";
import { STOCK_ROLES } from "@/lib/stock";
import { cn } from "@/lib/utils";
import type { LocationResponse, LocationType, StockResponse } from "@/types/api";
import { Filter } from "@/components/supply/parts";
import { LotsList, QuarantineList } from "./lots-list";
import { PlacePicker } from "./place-picker";
import { MovementsDialog } from "./movements-dialog";
import { OpeningDialog } from "./opening-dialog";

const VIEWS = {
  items: "Per barang",
  lots: "Per batch",
  quarantine: "Harus diambil dari rak",
};

/** `type` keeps the page to stores or to DCs; without it both are shown. */
export function StockPage({ type }: { type?: LocationType }) {
  return (
    <AdminPage
      title={type === "DC" ? "Stok gudang" : "Stok"}
      intro="Lihat sisa per barang dengan riwayatnya, atau per batch dengan tanggal kedaluwarsanya."
      className="max-w-4xl"
      roles={STOCK_ROLES}
    >
      <PlacePicker
        label={type === "DC" ? "Pilih gudang" : "Pilih toko atau gudang"}
        everywhere={["ADMIN", "PROCUREMENT"]}
        roles={type === "DC" ? ["DC_STAFF"] : undefined}
        type={type}
      >
        {(place, change) => (
          <Stock
            key={place.id}
            place={place}
            canOpen={Boolean(change)}
            onChange={change}
          />
        )}
      </PlacePicker>
    </AdminPage>
  );
}

function Stock({
  place,
  canOpen = false,
  onChange,
}: {
  place: LocationResponse;
  canOpen?: boolean;
  onChange?: () => void;
}) {
  const [view, setView] = useState("items");
  const [text, setText] = useState("");
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<StockResponse | null>(null);
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<StockResponse>(
    `/stock?${toQuery({ locationId: place.id, q, low: String(low), page, size: 12 })}`,
  );

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="place-heading" className="text-xl font-bold">
            {place.name}
          </h2>
          <p className="text-sm text-ink-700">
            {TYPE_LABEL[place.type]}, {place.city}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onChange ? (
            <Button variant="outline" onClick={onChange}>
              Ganti lokasi
            </Button>
          ) : null}
          {canOpen ? (
            <Button
              aria-haspopup="dialog"
              onClick={() => {
                setSaved(null);
                setAdding(true);
              }}
            >
              <Plus aria-hidden="true" />
              Isi stok awal
            </Button>
          ) : null}
        </div>
      </div>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          Stok awal {saved} sudah dicatat.
        </Notice>
      ) : null}

      <div className="mt-5">
        <Filter id="stock-view" value={view} options={VIEWS} onChange={setView} />
      </div>
      {view === "lots" ? <LotsList place={place} /> : null}
      {view === "quarantine" ? <QuarantineList place={place} /> : null}
      {view === "items" ? (
        <>
          <div role="search" className="mt-5 grid gap-2">
            <SearchField
              id="stock-search"
              label="Nama atau SKU"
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
                checked={low}
                onChange={(event) => {
                  setLow(event.target.checked);
                  setPage(0);
                }}
              />
              Hanya yang tersisa 10 atau kurang
            </label>
          </div>
          {data ? (
            <p role="status" className="text-sm tabular-nums text-ink-700">
              {formatNumber(data.page.totalElements)} barang
            </p>
          ) : null}

          <PagedList
            name="stok"
            data={
              data && {
                ...data,
                content: data.content.map((item) => ({ ...item, id: item.sku })),
              }
            }
            error={error}
            empty={
              q || low
                ? "Tidak ada barang yang cocok."
                : "Lokasi ini belum punya stok."
            }
            onRetry={reload}
            onPage={setPage}
          >
            {(item) => (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen(item)}
                className="flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">
                    {item.name}
                  </span>
                  <span className="block break-words text-xs">
                    {item.unit}, {item.sku}
                  </span>
                </span>
                <span className="text-right">
                  <span
                    className={cn(
                      "block text-xl font-bold leading-tight tabular-nums",
                      item.available <= 0 && "text-danger",
                    )}
                  >
                    {formatNumber(item.available)}
                  </span>
                  <span className="block text-xs">
                    {item.available <= 0
                      ? "Habis"
                      : item.available <= 10
                        ? "Sisa sedikit"
                        : "Tersedia"}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
              </button>
            )}
          </PagedList>
        </>
      ) : null}

      {open ? (
        <MovementsDialog
          key={open.sku}
          place={place}
          item={open}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {adding ? (
        <OpeningDialog
          place={place}
          onSaved={(name) => {
            setAdding(false);
            setSaved(name);
            reload();
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </section>
  );
}
