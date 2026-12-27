"use client";

import { useDeferredValue, useState } from "react";
import {
  Cookie,
  CupSoda,
  LayoutGrid,
  Plus,
  Search,
  ShoppingBasket,
  SoapDispenserDroplet,
  Soup,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addToCart, useCart } from "@/lib/cart";
import {
  CATEGORIES,
  PRODUCTS,
  type Product,
  type ProductCategory,
} from "@/lib/catalog";
import { formatMoney, formatNumber } from "@/lib/format";
import { ProductPhoto } from "./product-photo";

const CATEGORY_ICON: Record<ProductCategory | "Semua", LucideIcon> = {
  Semua: LayoutGrid,
  Sembako: Wheat,
  Minuman: CupSoda,
  Makanan: Soup,
  Snack: Cookie,
  Perawatan: SoapDispenserDroplet,
};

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
  product: Product;
  qty: number;
  eager: boolean;
}) {
  return (
    <li className="flex">
      <button
        type="button"
        onClick={() => addToCart(product)}
        className="group relative flex w-full flex-col overflow-hidden rounded-md border border-border bg-surface text-left transition-[border-color,transform] duration-150 hover:border-ink-900 active:scale-[0.98]"
      >
        <ProductPhoto
          product={product}
          eager={eager}
          sizes="(min-width: 1280px) 210px, (min-width: 640px) 33vw, 50vw"
          className="aspect-square w-full"
        />
        <span className="border-t border-border px-3 pt-2.5 text-sm font-semibold leading-tight">
          {product.name}
        </span>
        <span className="px-3 pb-2.5 pt-0.5 text-xs text-ink-500">
          {product.unit}
        </span>
        <ShelfPrice price={product.price} />
        <span className="sr-only">{formatMoney(product.price, "IDR")}</span>
        <span className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-bold">
          {qty ? `${qty} di keranjang` : "Tambah"}
          {qty ? (
            <ShoppingBasket aria-hidden="true" className="size-5" />
          ) : (
            <Plus aria-hidden="true" className="size-5" />
          )}
        </span>
      </button>
    </li>
  );
}

export function ProductGrid() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProductCategory | "Semua">("Semua");
  const needle = useDeferredValue(query).trim().toLowerCase();
  const lines = useCart();
  const qty = new Map(lines.map((line) => [line.product.id, line.qty]));

  const products = PRODUCTS.filter(
    (product) =>
      (category === "Semua" || product.category === category) &&
      product.name.toLowerCase().includes(needle),
  );

  return (
    <section aria-labelledby="catalog-heading">
      <h1 id="catalog-heading" className="sr-only">
        Belanja
      </h1>
      <div className="sticky top-0 z-20 -mx-4 bg-surface px-4 pb-3 pt-4 sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-500"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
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
          {CATEGORIES.map((item) => {
            const Icon = CATEGORY_ICON[item];
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-control bg-surface px-3.5 text-sm font-semibold transition-colors duration-150 hover:border-ink-900 aria-pressed:border-ink-900 aria-pressed:bg-ink-900 aria-pressed:text-white"
              >
                <Icon aria-hidden="true" className="size-4.5" />
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <p role="status" className="sr-only">
        {products.length} produk ditampilkan
      </p>
      {products.length === 0 ? (
        <div className="rounded-md bg-surface-muted px-5 py-8">
          <p className="text-lg font-bold">Produk tidak ditemukan</p>
          <p className="mt-1">
            Coba kata yang lebih pendek atau lihat semua rak.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              setQuery("");
              setCategory("Semua");
            }}
          >
            Tampilkan semua produk
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((product, index) => (
            <ShelfLabel
              key={product.id}
              product={product}
              eager={index < 4}
              qty={qty.get(product.id) ?? 0}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
