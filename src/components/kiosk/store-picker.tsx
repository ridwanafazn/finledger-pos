"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { cartCount, useCart } from "@/lib/cart";
import { toQuery } from "@/lib/catalog";
import { chooseStore, useStoredStore } from "@/lib/store";
import type { LocationResponse } from "@/types/api";

export function StorePicker() {
  const router = useRouter();
  const current = useStoredStore();
  const count = cartCount(useCart());
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<LocationResponse>(
    `/locations/search?${toQuery({ type: "STORE", q, page, size: 10 })}`,
  );

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Pilih toko</h1>
      <p className="mb-5 mt-1.5 max-w-prose text-ink-700">
        Barang dan stok mengikuti toko yang dipilih.
        {count
          ? ` Mengganti toko akan mengosongkan keranjang (${count} barang).`
          : ""}
      </p>
      <SearchField
        id="store-search"
        label="Nama toko atau kota"
        placeholder="Contoh: Subang"
        value={text}
        onChange={(value) => {
          setText(value);
          setPage(0);
        }}
      />
      <PagedList
        name="toko"
        data={data}
        error={error}
        empty="Tidak ada toko yang cocok. Coba nama kota yang lain."
        onRetry={reload}
        onPage={setPage}
      >
        {(store) => (
          <div className="flex min-h-18 items-center gap-3 py-2.5">
            <MapPin aria-hidden="true" className="size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{store.name}</p>
              <p className="break-words text-sm text-ink-700">
                {[store.address, store.city].filter(Boolean).join(", ")}
              </p>
            </div>
            {store.id === current?.id ? (
              <span className="text-sm font-bold">Toko Anda</span>
            ) : (
              <Button
                variant="outline"
                aria-label={`Pilih ${store.name}`}
                onClick={() => {
                  chooseStore(store);
                  router.push("/");
                }}
              >
                Pilih
              </Button>
            )}
          </div>
        )}
      </PagedList>
    </div>
  );
}
