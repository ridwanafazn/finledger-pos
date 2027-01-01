"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ShoppingBasket, Undo2 } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { usePage } from "@/hooks/use-page";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { TransactionSummaryResponse } from "@/types/api";
import { RefundDialog } from "./refund-dialog";
import { Requests } from "./requests";

export function RefundPage() {
  return (
    <AdminPage
      title="Pengembalian"
      intro="Pembeli mengajukan dari halaman pesanannya. Setelah disetujui, uang dan poin langsung kembali sebagai jurnal baru."
      className="max-w-4xl"
    >
      <Views />
    </AdminPage>
  );
}

const VIEWS = {
  REQUESTED: "Menunggu keputusan",
  COMPLETED: "Disetujui",
  REJECTED: "Ditolak",
  PAYMENTS: "Cari dari pembayaran",
} as const;
type View = keyof typeof VIEWS;

function Views() {
  const [view, setView] = useState<View>("REQUESTED");
  return (
    <>
      <div className="mt-5 grid gap-1.5 sm:w-64">
        <Label htmlFor="view">Tampilkan</Label>
        <Select
          id="view"
          value={view}
          onChange={(event) => setView(event.target.value as View)}
        >
          {Object.entries(VIEWS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {view === "PAYMENTS" ? (
        <Payments />
      ) : (
        <Requests key={view} status={view} />
      )}
    </>
  );
}

/** Payments of an order go back per item, from the order itself. */
const orderIdOf = ({ idempotencyKey }: TransactionSummaryResponse) =>
  /^ORDER-PAY-(.+)$/.exec(idempotencyKey)?.[1];

function Payments() {
  const [text, setText] = useState("");
  const [customer, setCustomer] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<TransactionSummaryResponse | null>(null);
  const query = new URLSearchParams({
    referenceType: "PAYMENT",
    size: "12",
    page: String(page),
    ...(customer && { ownerId: customer }),
  });
  const { data, error, reload } = usePage<TransactionSummaryResponse>(
    `/ledger/transactions?${query}`,
  );

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    setCustomer(text.trim().toLowerCase());
    setPage(0);
  }

  return (
    <>
      <form
        role="search"
        className="mt-6 flex max-w-lg items-end gap-2"
        onSubmit={handleSearch}
      >
        <div className="grid min-w-0 flex-1 gap-1.5">
          <Label htmlFor="customer">Username pelanggan</Label>
          <Input
            id="customer"
            type="search"
            autoCapitalize="none"
            spellCheck={false}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" className="h-12">
          Cari
        </Button>
      </form>

      <PagedList
        name="pembayaran"
        data={data}
        error={error}
        empty={
          customer
            ? `Tidak ada belanja dari ${customer}. Tulis username lengkapnya, atau kosongkan untuk melihat semua.`
            : "Belum ada belanja."
        }
        onRetry={reload}
        onPage={setPage}
      >
        {(payment) => {
          const Icon = payment.reversedById ? Undo2 : ShoppingBasket;
          const orderId = orderIdOf(payment);
          const row =
            "flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label";
          const content = (
            <>
              <Icon aria-hidden="true" className="size-6 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">
                  {payment.payerId}
                </span>
                <span className="block text-xs">
                  {formatDateTime(payment.createdAt)}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-bold tabular-nums">
                  {formatMoney(payment.totalAmount, "IDR")}
                </span>
                {payment.reversedById ? (
                  <span className="block text-xs">Sudah dikembalikan</span>
                ) : payment.refundedAmount ? (
                  <span className="block text-xs">Dikembalikan sebagian</span>
                ) : null}
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </>
          );
          return orderId ? (
            <Link href={`/pesanan/${orderId}`} className={row}>
              {content}
            </Link>
          ) : (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(payment)}
              className={row}
            >
              {content}
            </button>
          );
        }}
      </PagedList>

      {open ? (
        <RefundDialog
          key={open.id}
          payment={open}
          onRefunded={reload}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
