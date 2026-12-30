"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Cookie,
  CupSoda,
  LayoutGrid,
  Plus,
  Search,
  ShoppingBasket,
  SoapDispenserDroplet,
  Soup,
  Store,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounced } from "@/hooks/use-debounced";
import { useShelf } from "@/hooks/use-shelf";
import { useStore } from "@/hooks/use-store";
import { addToCart, useCart } from "@/lib/cart";
import { CATEGORIES } from "@/lib/catalog";
import { formatMoney, formatNumber } from "@/lib/format";
import type { ChosenStore } from "@/lib/store";
import type { ProductResponse } from "@/types/api";
import { ProductPhoto } from "./product-photo";

const CATEGORY_ICON: Record<string, LucideIcon> = {
  Sembako: Wheat,
  Minuman: CupSoda,
  Makanan: Soup,
  Snack: Cookie,
  Perawatan: SoapDispenserDroplet,
};
const GRID = "grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4";

/** Shelf price: the thousands are what a shopper reads first. */
function ShelfPrice({ price }: { price: number }) {
  const text = formatNumber(price);
  const cut = text.lastIndexOf(".");
  return (
    <span
      aria-hidden="true"
      className="mt-auto flex items-start gap-1 bg-label px-3 pb-2 pt-2.5 font-extrabold leading-none tracking-tight transition-colors duration-150 [font-stretch:75%] group-hover:bg-label-hover"
    >
      <span className="mt-0.5 text-sm">Rp</span>
      <span className="text-[2.5rem] leading-[0.9]">
        {cut < 0 ? text : text.slice(0, cut)}
      </span>
      {cut < 0 ? null : (
        <span className="text-xl leading-none">{text.slice(cut + 1)}</span>
      )}
    </span>
  );
}

function ShelfLabel({
  product,
  qty,
  eager,
}: {
  product: ProductResponse;
  qty: number;
  eager: boolean;
}) {
  const out = product.availability === "OUT";
  return (
    <li className="flex flex-col overflow-hidden rounded-md border border-border bg-surface transition-colors duration-150 hover:border-ink-900">
      <Link
        href={`/produk/${product.sku}`}
        className="group/link flex flex-1 flex-col -outline-offset-3"
      >
        <ProductPhoto
          product={product}
          eager={eager}
          sizes="(min-width: 1280px) 210px, (min-width: 640px) 33vw, 50vw"
          className="aspect-square w-full"
        />
        <span className="border-t border-border px-3 pt-2.5 text-sm font-semibold leading-tight group-hover/link:underline">
          {product.name}
        </span>
        <span className="px-3 pb-2.5 pt-0.5 text-xs text-ink-500">
          {product.unit}
          {product.kind === "BUNDLE" ? ", paket" : ""}
          {product.availability === "LOW" ? (
            <span className="block font-semibold text-danger">
              Sisa sedikit
            </span>
          ) : null}
        </span>
      </Link>
      <button
        type="button"
        disabled={out}
        onClick={() => addToCart(product)}
        className="group flex w-full flex-col text-left -outline-offset-3 disabled:text-ink-500"
      >
        <span className="sr-only">
          {product.name}, {formatMoney(product.price, "IDR")},
        </span>
        <ShelfPrice price={product.price} />
        <span className="flex min-h-11 items-center justify-between gap-2 px-3 py-2 text-sm font-bold">
          {out ? "Habis" : qty ? `${qty} di keranjang` : "Tambah"}
          {out ? null : qty ? (
            <ShoppingBasket aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <Plus aria-hidden="true" className="size-5 shrink-0" />
          )}
        </span>
      </button>
    </li>
  );
}

function ShelfSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Memuat produk</span>
      <div className={GRID}>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="aspect-[5/9]" />
        ))}
      </div>
    </div>
  );
}

export function ProductGrid() {
  const { store, problem, retry } = useStore();

  return (
    <section aria-labelledby="catalog-heading">
      <h1 id="catalog-heading" className="sr-only">
        Belanja
      </h1>
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 pt-3">
        <p className="flex min-w-0 items-center gap-2 text-sm">
          <Store aria-hidden="true" className="size-4.5 shrink-0" />
          {store ? (
            <span className="min-w-0">
              Belanja dari <b>{store.name}</b>, {store.city}
            </span>
          ) : (
            "Mencari toko"
          )}
        </p>
        <Link
          href="/pilih-toko"
          className="flex min-h-11 items-center text-sm font-bold underline underline-offset-4 hover:no-underline"
        >
          Ganti toko
        </Link>
      </div>
      {store ? (
        <Shelf key={store.id} store={store} />
      ) : problem ? (
        <Notice tone="danger" className="mt-4">
          <p>Toko tidak dapat dimuat. {problem}</p>
          <Button variant="outline" className="mt-3" onClick={retry}>
            Coba lagi
          </Button>
        </Notice>
      ) : (
        <div className="mt-4">
          <ShelfSkeleton />
        </div>
      )}
    </section>
  );
}

function Shelf({ store }: { store: ChosenStore }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const q = useDebounced(text.trim());
  const { shelf, waiting, error, more, loadingMore, retry } = useShelf({
    locationId: store.id,
    category,
    q,
  });
  const lines = useCart();
  const qty = new Map(lines.map((line) => [line.product.sku, line.qty]));

  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 bg-surface px-4 pb-3 pt-2 sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-500"
          />
          <Input
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Cari produk"
            aria-label="Cari produk"
            className="pl-11"
          />
        </div>
        <div
          role="group"
          aria-label="Kategori"
          className="no-scrollbar -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6"
        >
          {["", ...CATEGORIES].map((item) => {
            const Icon = CATEGORY_ICON[item] ?? LayoutGrid;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-control bg-surface px-3.5 text-sm font-semibold transition-colors duration-150 hover:border-ink-900 aria-pressed:border-ink-900 aria-pressed:bg-ink-900 aria-pressed:text-white"
              >
                <Icon aria-hidden="true" className="size-4.5" />
                {item || "Semua"}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <Notice tone="danger" className="mb-4">
          <p>Produk tidak dapat dimuat. {error}</p>
          <Button variant="outline" className="mt-3" onClick={retry}>
            Coba lagi
          </Button>
        </Notice>
      ) : null}
      <p role="status" className="sr-only">
        {shelf && !waiting
          ? `${shelf.products.length} dari ${shelf.total} produk ditampilkan`
          : ""}
      </p>
      {!shelf ? (
        error ? null : (
          <ShelfSkeleton />
        )
      ) : shelf.products.length === 0 ? (
        <div className="rounded-md bg-surface-muted px-5 py-8">
          <p className="text-lg font-bold">Produk tidak ditemukan</p>
          <p className="mt-1">
            {q || category
              ? "Coba kata yang lebih pendek atau lihat semua rak."
              : "Toko ini belum punya barang. Pilih toko lain untuk belanja."}
          </p>
          {q || category ? (
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                setText("");
                setCategory("");
              }}
            >
              Tampilkan semua produk
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className={GRID} aria-busy={waiting}>
          {shelf.products.map((product, index) => (
            <ShelfLabel
              key={product.sku}
              product={product}
              eager={index < 4}
              qty={qty.get(product.sku) ?? 0}
            />
          ))}
        </ul>
      )}
      {shelf && shelf.next !== null ? (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button
            variant="outline"
            aria-busy={loadingMore}
            onClick={() => void more()}
          >
            {loadingMore ? "Memuat produk" : "Tampilkan lebih banyak"}
          </Button>
          <span className="text-sm tabular-nums text-ink-700">
            {formatNumber(shelf.products.length)} dari{" "}
            {formatNumber(shelf.total)} produk
          </span>
        </div>
      ) : null}
    </>
  );
}
