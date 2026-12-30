"use client";

import { useState } from "react";
import { ChevronRight, Package, Plus } from "lucide-react";
import { ProductPhoto } from "@/components/kiosk/product-photo";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { CATEGORIES, toQuery } from "@/lib/catalog";
import { formatMoney, formatNumber } from "@/lib/format";
import type { ProductResponse } from "@/types/api";
import { ProductDialog } from "./product-dialog";

export function ProductsPage() {
  return (
    <AdminPage
      title="Produk"
      intro="Satu katalog untuk semua toko. Perubahan harga langsung berlaku di semua rak."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <Products />
    </AdminPage>
  );
}

function Products() {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<ProductResponse | null>(null);
  const [adding, setAdding] = useState<"product" | "bundle" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<ProductResponse>(
    `/products?${toQuery({ q, category, status, page, size: 12 })}`,
  );

  function handleSaved(product: ProductResponse) {
    setOpen(null);
    setAdding(null);
    setSaved(product.name);
    reload();
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          aria-haspopup="dialog"
          onClick={() => {
            setSaved(null);
            setAdding("product");
          }}
        >
          <Plus aria-hidden="true" />
          Tambah produk
        </Button>
        <Button
          variant="outline"
          aria-haspopup="dialog"
          onClick={() => {
            setSaved(null);
            setAdding("bundle");
          }}
        >
          <Package aria-hidden="true" />
          Tambah paket
        </Button>
      </div>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved} sudah disimpan.
        </Notice>
      ) : null}

      <div
        role="search"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem] sm:gap-4"
      >
        <div className="col-span-2 sm:col-span-1">
          <SearchField
            id="product-search"
            label="Nama atau SKU"
            value={text}
            onChange={(value) => {
              setText(value);
              setPage(0);
            }}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="category">Kategori</Label>
          <Select
            id="category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(0);
            }}
          >
            <option value="">Semua</option>
            {CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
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
            <option value="ACTIVE">Dijual</option>
            <option value="INACTIVE">Dihentikan</option>
          </Select>
        </div>
      </div>
      {data ? (
        <p role="status" className="mt-4 text-sm tabular-nums text-ink-700">
          {formatNumber(data.page.totalElements)} produk
        </p>
      ) : null}

      <PagedList
        name="produk"
        data={
          data && {
            ...data,
            content: data.content.map((item) => ({ ...item, id: item.sku })),
          }
        }
        error={error}
        empty="Tidak ada produk yang cocok. Ubah kata pencarian atau pilihannya."
        onRetry={reload}
        onPage={setPage}
      >
        {(product) => (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setSaved(null);
              setOpen(product);
            }}
            className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
          >
            <ProductPhoto
              product={product}
              sizes="48px"
              className="size-12 rounded-md"
            />
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold">
                {product.name}
              </span>
              <span className="block break-words text-xs">
                {product.unit}, {product.sku}
              </span>
            </span>
            <span className="text-right">
              <span className="block text-sm font-semibold tabular-nums">
                {formatMoney(product.price, "IDR")}
              </span>
              <span className="block text-xs">
                {product.status === "INACTIVE"
                  ? "Dihentikan"
                  : product.kind === "BUNDLE"
                    ? "Paket"
                    : product.category}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
          </button>
        )}
      </PagedList>

      {open ? (
        <ProductDialog
          key={open.sku}
          product={open}
          onSaved={handleSaved}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {adding ? (
        <ProductDialog
          bundle={adding === "bundle"}
          onSaved={handleSaved}
          onClose={() => setAdding(null)}
        />
      ) : null}
    </>
  );
}
