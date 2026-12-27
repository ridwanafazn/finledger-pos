"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsAdmin } from "@/hooks/use-session";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatMoney } from "@/lib/format";
import { fetchBatches } from "@/lib/settlement";
import type { SettlementResponse } from "@/types/api";
import { BatchDialog } from "./batch-dialog";
import { STATUS } from "./batch-parts";
import { NewBatch } from "./new-batch";

export function SettlementPage() {
  const admin = useIsAdmin();
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Pencairan ke toko</h1>
      <p className="mt-1.5 max-w-prose text-ink-700">
        Hasil penjualan toko dikumpulkan per periode, dikurangi pengembalian dan
        fee, lalu dibayar sekali.
      </p>
      {admin === false ? (
        <div className="mt-6 max-w-lg rounded-md bg-surface-muted px-5 py-7">
          <p className="text-lg font-bold">Halaman ini khusus admin</p>
          <p className="mt-1">Masuk dengan akun Admin untuk membukanya.</p>
          <Button asChild className="mt-4">
            <Link href="/akun">Buka halaman akun</Link>
          </Button>
        </div>
      ) : null}
      {admin ? <Settlements /> : null}
    </div>
  );
}

function Settlements() {
  const [batches, setBatches] = useState<SettlementResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      fetchBatches().then(
        (next) => {
          setBatches(next);
          setError(null);
        },
        (caught: unknown) => {
          const problem = toApiProblem(caught);
          setError(problem.detail ?? problem.title);
        },
      ),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  /** Shows a new or changed batch at once, without waiting for the list. */
  function handleChange(batch: SettlementResponse) {
    setBatches((current) =>
      current?.some((item) => item.id === batch.id)
        ? current.map((item) => (item.id === batch.id ? batch : item))
        : [batch, ...(current ?? [])],
    );
  }

  const open = batches?.find((batch) => batch.id === openId) ?? null;

  if (error) {
    return (
      <Notice tone="danger" className="mt-6">
        <p>Daftar batch tidak dapat dimuat. {error}</p>
        <Button variant="outline" className="mt-3" onClick={() => void load()}>
          Coba lagi
        </Button>
      </Notice>
    );
  }

  if (!batches) {
    return (
      <div role="status" className="mt-8 grid gap-2 lg:max-w-md">
        <span className="sr-only">Memuat batch</span>
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-16" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <NewBatch
        batches={batches}
        onCreated={(batch) => {
          handleChange(batch);
          setOpenId(batch.id);
        }}
      />
      <section aria-labelledby="batches-heading">
        <h2 id="batches-heading" className="text-xl font-bold tracking-tight">
          Daftar batch
        </h2>
        {batches.length === 0 ? (
          <p className="mt-3 rounded-md bg-surface-muted px-4 py-5">
            Belum ada batch. Hitung satu periode untuk membuat yang pertama.
          </p>
        ) : (
          <ul className="mt-3 border-t border-border">
            {batches.map((batch) => {
              const { icon: Icon, label } = STATUS[batch.status];
              return (
                <li key={batch.id} className="border-b border-border">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setOpenId(batch.id)}
                    className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
                  >
                    <Icon aria-hidden="true" className="size-6 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-semibold">
                        {batch.merchantId}
                      </span>
                      <span className="block text-xs">
                        Sampai {formatDateTime(batch.periodEnd)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-bold tabular-nums">
                        {formatMoney(batch.netAmount, batch.currency)}
                      </span>
                      <span className="block text-xs">{label}</span>
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-5 shrink-0"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <BatchDialog
        key={open?.id}
        batch={open}
        onChange={handleChange}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
