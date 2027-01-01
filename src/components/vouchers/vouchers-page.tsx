"use client";

import { useState } from "react";
import { ChevronRight, TicketPlus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { usePage } from "@/hooks/use-page";
import { formatMoney, formatNumber } from "@/lib/format";
import { voucherState } from "@/lib/vouchers";
import type { VoucherResponse } from "@/types/api";
import { NewVoucherDialog } from "./new-voucher-dialog";
import { VoucherDialog } from "./voucher-dialog";
import { STATE } from "./voucher-state";

export function VouchersPage() {
  return (
    <AdminPage
      title="Voucher"
      intro="Buat hadiah atau potongan belanja yang ditukar pelanggan dengan A-Poin, dan atur kapan bisa ditukar."
      className="max-w-4xl"
    >
      <Vouchers />
    </AdminPage>
  );
}

function Vouchers() {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<VoucherResponse | null>(null);
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = usePage<VoucherResponse>(
    `/vouchers?size=12&page=${page}${filter && `&${filter}`}`,
  );

  function change(next: string) {
    setFilter(next);
    setPage(0);
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <Button aria-haspopup="dialog" onClick={() => setAdding(true)}>
          <TicketPlus aria-hidden="true" />
          Tambah voucher
        </Button>
        <div className="grid w-full gap-1.5 sm:w-52">
          <Label htmlFor="status">Tampilkan</Label>
          <Select
            id="status"
            value={filter}
            onChange={(event) => change(event.target.value)}
          >
            <option value="">Semua voucher</option>
            <option value="activeOnly=true">Bisa ditukar</option>
            <option value="status=DRAFT">Draf</option>
            <option value="status=INACTIVE">Dihentikan</option>
          </Select>
        </div>
      </div>

      <PagedList
        name="voucher"
        data={data}
        error={error}
        empty={
          filter
            ? "Tidak ada voucher dengan status ini."
            : "Belum ada voucher. Tambahkan satu supaya pelanggan bisa menukar poinnya."
        }
        onRetry={reload}
        onPage={setPage}
      >
        {(voucher) => {
          const { label, icon: Icon } = STATE[voucherState(voucher)];
          return (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(voucher)}
              className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">
                  {voucher.name}
                </span>
                <span className="block break-words text-xs">
                  {voucher.code}, {formatMoney(voucher.pointsCost, "A_POIN")}
                  {voucher.discountAmount
                    ? `, potongan ${formatMoney(voucher.discountAmount, "IDR")}`
                    : ""}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs tabular-nums">
                  Sisa {formatNumber(voucher.remainingQuota)} dari{" "}
                  {formatNumber(voucher.totalQuota)}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </button>
          );
        }}
      </PagedList>

      {open ? (
        <VoucherDialog
          key={open.id}
          voucher={open}
          onChange={(voucher) => {
            setOpen(voucher);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {adding ? (
        <NewVoucherDialog
          onCreated={(voucher) => {
            setAdding(false);
            change("");
            reload();
            setOpen(voucher);
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
