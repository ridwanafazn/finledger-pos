"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, Plus, ShoppingBasket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { useStore } from "@/hooks/use-store";
import { toApiProblem } from "@/lib/api";
import { addToCart, cartCount, useCart } from "@/lib/cart";
import { availabilityUrl, fetchProduct, storeRow } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { chooseStore, type ChosenStore } from "@/lib/store";
import type {
  ApiProblem,
  ProductResponse,
  StoreAvailability,
} from "@/types/api";
import { AvailabilityText } from "./availability-text";
import { ProductPhoto } from "./product-photo";

export function ProductDetail({ sku }: { sku: string }) {
  const { store, problem, retry } = useStore();
  return (
    <div className="mx-auto max-w-4xl px-4 pb-28 pt-4 sm:px-6 lg:pb-12">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4.5" />
        Kembali belanja
      </Link>
      {store ? (
        <Detail key={sku} sku={sku} store={store} />
      ) : problem ? (
        <Notice tone="danger" className="mt-3">
          <p>Toko tidak dapat dimuat. {problem}</p>
          <Button variant="outline" className="mt-3" onClick={retry}>
            Coba lagi
          </Button>
        </Notice>
      ) : (
        <Loading />
      )}
    </div>
  );
}

function Loading() {
  return (
    <div role="status" className="mt-3 grid gap-6 sm:grid-cols-2">
      <span className="sr-only">Memuat produk</span>
      <Skeleton className="aspect-square" />
      <div className="grid content-start gap-3">
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-16 w-40" />
      </div>
    </div>
  );
}

function Detail({ sku, store }: { sku: string; store: ChosenStore }) {
  const [answer, setAnswer] = useState<{
    storeId: string;
    product: ProductResponse;
  } | null>(null);
  const [error, setError] = useState<ApiProblem | null>(null);
  const [version, setVersion] = useState(0);
  const lines = useCart();

  useEffect(() => {
    let stale = false;
    fetchProduct(sku, store.id).then(
      (product) => {
        if (stale) return;
        setAnswer({ storeId: store.id, product });
        setError(null);
      },
      (caught: unknown) => {
        if (!stale) setError(toApiProblem(caught));
      },
    );
    return () => {
      stale = true;
    };
  }, [sku, store.id, version]);

  if (error) {
    return error.status === 404 ? (
      <div className="mt-3 rounded-md bg-surface-muted px-5 py-8">
        <h1 className="text-lg font-bold">Produk tidak ditemukan</h1>
        <p className="mt-1">Produk ini tidak ada atau sudah tidak dijual.</p>
      </div>
    ) : (
      <Notice tone="danger" className="mt-3">
        <p>Produk tidak dapat dimuat. {error.detail ?? error.title}</p>
        <Button
          variant="outline"
          className="mt-3"
          onClick={() => setVersion((current) => current + 1)}
        >
          Coba lagi
        </Button>
      </Notice>
    );
  }
  if (!answer) return <Loading />;

  const { product } = answer;
  // The answer for the previous store says nothing about this one.
  const known = answer.storeId === store.id;
  const sold = known && product.availability;
  const qty = lines.find((line) => line.product.sku === sku)?.qty ?? 0;

  return (
    <>
      <div className="mt-3 grid gap-6 sm:grid-cols-2 sm:gap-8">
        <ProductPhoto
          product={product}
          eager
          sizes="(min-width: 896px) 400px, (min-width: 640px) 45vw, 100vw"
          className="aspect-square w-full rounded-lg border border-border max-sm:aspect-[4/3]"
        />
        <div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            {product.name}
          </h1>
          <p className="mt-1 text-ink-700">
            {product.unit}, {product.category}
          </p>
          <p className="mt-4 inline-block bg-label px-4 py-2 text-4xl font-extrabold tracking-tight [font-stretch:75%]">
            {formatMoney(product.price, "IDR")}
          </p>

          {product.components.length ? (
            <div className="mt-5">
              <h2 className="text-lg font-bold">Isi paket</h2>
              <ul className="mt-1.5 border-t border-border">
                {product.components.map((part) => (
                  <li
                    key={part.sku}
                    className="flex justify-between gap-3 border-b border-border py-2 text-sm"
                  >
                    <span>
                      {part.name}, {part.unit}
                    </span>
                    <span className="font-bold tabular-nums">
                      {part.quantity}×
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-5" role="status">
            {known ? (
              <>
                <p className="text-sm">
                  Di <b>{store.name}</b>, {store.city}
                </p>
                {sold ? (
                  <AvailabilityText value={sold} />
                ) : (
                  <p className="text-sm font-bold">Tidak dijual di toko ini</p>
                )}
              </>
            ) : (
              <Skeleton className="h-11 w-48" />
            )}
          </div>
          <Button
            size="lg"
            className="mt-4 w-full"
            disabled={!sold || sold === "OUT"}
            onClick={() => addToCart(product)}
          >
            <Plus aria-hidden="true" />
            Tambah ke keranjang
          </Button>
          {qty ? (
            <Link
              href="/"
              className="mt-2 flex min-h-11 items-center justify-center gap-2 text-sm font-bold underline underline-offset-4 hover:no-underline"
            >
              <ShoppingBasket aria-hidden="true" className="size-4.5" />
              {qty} di keranjang, lihat keranjang
            </Link>
          ) : null}
        </div>
      </div>
      <Stores sku={sku} current={store} />
    </>
  );
}

function Stores({ sku, current }: { sku: string; current: ChosenStore }) {
  const count = cartCount(useCart());
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<StoreAvailability>(
    availabilityUrl(sku, q, page),
  );

  return (
    <section aria-labelledby="stores-heading" className="mt-10">
      <h2 id="stores-heading" className="text-2xl font-bold tracking-tight">
        Toko yang menjual
      </h2>
      <p className="mb-4 mt-1 text-ink-700">
        Yang masih tersedia tampil lebih dulu.
        {count
          ? ` Mengganti toko akan mengosongkan keranjang (${count} barang).`
          : ""}
      </p>
      <SearchField
        id="availability-search"
        label="Nama toko atau kota"
        value={text}
        onChange={(value) => {
          setText(value);
          setPage(0);
        }}
      />
      <PagedList
        name="toko"
        data={data && { ...data, content: data.content.map(storeRow) }}
        error={error}
        empty="Tidak ada toko yang cocok."
        onRetry={reload}
        onPage={setPage}
      >
        {({ location, availability }) => (
          <div className="flex min-h-18 flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
            <MapPin aria-hidden="true" className="size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{location.name}</p>
              <p className="text-sm text-ink-700">{location.city}</p>
              <AvailabilityText value={availability} />
            </div>
            {location.id === current.id ? (
              <span className="text-sm font-bold">Toko Anda</span>
            ) : (
              <Button
                variant="outline"
                aria-label={`Pilih ${location.name}`}
                onClick={() => {
                  chooseStore(location);
                  window.scrollTo({ top: 0 });
                }}
              >
                Pilih toko ini
              </Button>
            )}
          </div>
        )}
      </PagedList>
    </section>
  );
}
