"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Coins,
  Landmark,
  ShoppingBasket,
  Ticket,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { JournalPanel } from "@/components/journal/journal-panel";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TRANSACTION_PAGE_SIZE,
  useJournal,
  useTransactions,
} from "@/hooks/use-transactions";
import { useIsAdmin } from "@/hooks/use-session";
import { formatDateTime, formatMoney } from "@/lib/format";
import { TRANSACTION_TITLE } from "@/lib/journal";
import { cn } from "@/lib/utils";
import type { ReferenceType, TransactionSummaryResponse } from "@/types/api";

const TYPE_ICON: Record<ReferenceType, LucideIcon> = {
  PAYMENT: ShoppingBasket,
  REWARD: Coins,
  REDEMPTION: Ticket,
  REFUND: Undo2,
  SETTLEMENT: Landmark,
};

/** The summary has no currency; only these types always use a single unit. */
function amountLabel(item: TransactionSummaryResponse): string | null {
  switch (item.referenceType) {
    case "PAYMENT":
    case "SETTLEMENT":
      return formatMoney(item.totalAmount, "IDR");
    case "REWARD":
    case "REDEMPTION":
      return formatMoney(item.totalAmount, "A_POIN");
    default:
      return null;
  }
}

function Detail({
  item,
  showOwner,
}: {
  item: TransactionSummaryResponse;
  showOwner: boolean;
}) {
  return (
    <>
      <JournalPanel transactionId={item.id} />
      <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-500">Waktu</dt>
          <dd>{formatDateTime(item.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-500">Jenis jurnal</dt>
          <dd>{item.referenceType}</dd>
        </div>
        {showOwner && item.ownerId ? (
          <div className="sm:col-span-2">
            <dt className="text-xs text-ink-500">Pemilik</dt>
            <dd className="break-words">{item.ownerId}</dd>
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-500">Nomor transaksi</dt>
          <dd className="break-all font-mono text-xs">{item.id}</dd>
        </div>
      </dl>
    </>
  );
}

export function LedgerPanel() {
  const requested = useSearchParams().get("tx");
  const { version } = useWalletContext();
  /** Only an admin sees transactions of more than one account. */
  const admin = useIsAdmin() === true;
  const [size, setSize] = useState(TRANSACTION_PAGE_SIZE);
  const { items, error, hasMore } = useTransactions(size, version);
  // undefined: nothing picked yet. null: the open row was closed.
  const [picked, setPicked] = useState<string | null | undefined>(
    requested ?? undefined,
  );

  const openId = picked === undefined ? null : picked;
  // The wide layout always shows a journal; the narrow one opens on demand.
  // A deep link may point past the loaded pages; list that transaction first.
  const missingId =
    items && requested && !items.some((item) => item.id === requested)
      ? requested
      : null;
  const { journal: linked } = useJournal(missingId);
  const rows: TransactionSummaryResponse[] | null =
    items && linked
      ? [
          {
            ...linked,
            entryCount: linked.entries.length,
            totalAmount: linked.totalDebit,
          },
          ...items,
        ]
      : items;
  const shown = rows?.find((item) => item.id === openId) ?? rows?.[0] ?? null;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Riwayat transaksi</h1>
      <p className="mt-1.5 max-w-prose text-ink-700">
        Setiap transaksi tersimpan sebagai jurnal yang tidak bisa diubah. Buka
        satu untuk melihat dari mana nilainya keluar dan ke mana masuknya.
      </p>

      {error ? (
        <Notice tone="danger" className="mt-6">
          Riwayat tidak dapat dimuat. {error.detail ?? error.title}
        </Notice>
      ) : null}

      {items === null && !error ? (
        <div role="status" className="mt-6 grid gap-2 lg:max-w-md">
          <span className="sr-only">Memuat riwayat</span>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : null}

      {rows?.length === 0 ? (
        <div className="mt-6 max-w-lg rounded-md bg-surface-muted px-5 py-7">
          <p className="text-lg font-bold">Belum ada transaksi</p>
          <p className="mt-1">Belanja sekali untuk melihat jurnal pertama.</p>
          <Button asChild className="mt-4">
            <Link href="/">Mulai belanja</Link>
          </Button>
        </div>
      ) : null}

      {rows && rows.length > 0 ? (
        <div className="mt-6 gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div>
            <ul className="border-t border-border">
              {rows.map((item) => {
                const open = item.id === openId;
                const Icon = TYPE_ICON[item.referenceType] ?? ShoppingBasket;
                return (
                  <li key={item.id} className="border-b border-border">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setPicked(open ? null : item.id)}
                      className={cn(
                        "flex min-h-16 w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors duration-150",
                        open ? "bg-label" : "hover:bg-surface-muted",
                        item.id === shown?.id && "lg:bg-label",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-6 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {TRANSACTION_TITLE[item.referenceType] ??
                            item.referenceType}
                        </span>
                        <span className="block break-words text-xs">
                          {admin && item.ownerId ? `${item.ownerId}, ` : null}
                          {formatDateTime(item.createdAt)}
                          {item.reversedById
                            ? ", sudah dikembalikan"
                            : item.refundedAmount
                              ? ", dikembalikan sebagian"
                              : null}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 font-bold tabular-nums">
                        {amountLabel(item)}
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "size-5 transition-transform duration-150 lg:hidden",
                            open && "rotate-180",
                          )}
                        />
                      </span>
                    </button>
                    {open ? (
                      <div className="px-3 pb-6 pt-4 lg:hidden">
                        <Detail item={item} showOwner={admin} />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {hasMore ? (
              <Button
                variant="outline"
                className="mt-4 w-full"
                onClick={() =>
                  setSize((current) => current + TRANSACTION_PAGE_SIZE)
                }
              >
                Muat lebih banyak
              </Button>
            ) : null}
          </div>

          {shown ? (
            <section
              aria-labelledby="journal-heading"
              className="sticky top-6 hidden self-start rounded-lg border border-border p-6 lg:block"
            >
              <h2
                id="journal-heading"
                className="mb-5 text-2xl font-bold tracking-tight"
              >
                {[TRANSACTION_TITLE[shown.referenceType], amountLabel(shown)]
                  .filter(Boolean)
                  .join(" ")}
              </h2>
              <Detail item={shown} showOwner={admin} />
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
