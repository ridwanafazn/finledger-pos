"use client";

import { useState } from "react";
import { ChevronRight, Plus, Store, Warehouse } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { TYPE_LABEL } from "@/lib/locations";
import type { LocationResponse } from "@/types/api";
import { LocationDialog } from "./location-dialog";

export function LocationsPage() {
  return (
    <AdminPage
      title="Toko dan gudang"
      intro="Toko milik sendiri, toko waralaba, dan pusat distribusi."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <Locations />
    </AdminPage>
  );
}

function Locations() {
  const [text, setText] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<LocationResponse | "new" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<LocationResponse>(
    `/locations/search?${toQuery({ q, type, status, page, size: 12 })}`,
  );

  function show(next: LocationResponse | "new") {
    setSaved(null);
    setOpen(next);
  }

  return (
    <>
      <Button
        className="mt-5"
        aria-haspopup="dialog"
        onClick={() => show("new")}
      >
        <Plus aria-hidden="true" />
        Tambah lokasi
      </Button>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved} sudah disimpan.
        </Notice>
      ) : null}

      <div
        role="search"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_9rem] sm:gap-4"
      >
        <div className="col-span-2 sm:col-span-1">
          <SearchField
            id="location-search"
            label="Nama, kode, atau kota"
            value={text}
            onChange={(value) => {
              setText(value);
              setPage(0);
            }}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="type">Jenis</Label>
          <Select
            id="type"
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(0);
            }}
          >
            <option value="">Semua</option>
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="status">Status</Label>
          <Select
            id="status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">Semua</option>
            <option value="ACTIVE">Buka</option>
            <option value="INACTIVE">Ditutup</option>
          </Select>
        </div>
      </div>
      {data ? (
        <p role="status" className="mt-4 text-sm tabular-nums text-ink-700">
          {formatNumber(data.page.totalElements)} lokasi
        </p>
      ) : null}

      <PagedList
        name="lokasi"
        data={data}
        error={error}
        empty="Tidak ada lokasi yang cocok. Ubah kata pencarian atau pilihannya."
        onRetry={reload}
        onPage={setPage}
      >
        {(place) => {
          const Icon = place.type === "STORE" ? Store : Warehouse;
          return (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => show(place)}
              className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">
                  {place.name}
                </span>
                <span className="block break-words text-xs">
                  {place.city}, {place.code}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-semibold">
                  {place.type === "DC"
                    ? "Gudang"
                    : place.ownership === "FRANCHISE"
                      ? "Waralaba"
                      : "Milik sendiri"}
                </span>
                <span className="block text-xs">
                  {place.status === "ACTIVE" ? "Buka" : "Ditutup"}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </button>
          );
        }}
      </PagedList>

      {open ? (
        <LocationDialog
          key={open === "new" ? open : open.id}
          place={open === "new" ? undefined : open}
          onSaved={(place) => {
            setOpen(null);
            setSaved(place.name);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
