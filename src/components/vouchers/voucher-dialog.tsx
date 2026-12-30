"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { fetchVoucher, setVoucherStatus, voucherState } from "@/lib/vouchers";
import type { VoucherResponse } from "@/types/api";
import { STATE } from "./voucher-state";

const EXPLAIN = {
  live: "Pelanggan melihat voucher ini di halaman Belanja.",
  scheduled: "Voucher muncul di halaman Belanja saat waktunya mulai.",
  draft: "Pelanggan belum melihat voucher ini. Periksa isinya, lalu aktifkan.",
  stopped: "Pelanggan tidak bisa menukarnya sampai diaktifkan lagi.",
  empty: "Semua kuota sudah ditukar, jadi tidak tampil lagi ke pelanggan.",
  ended: "Periodenya sudah lewat, jadi tidak tampil lagi ke pelanggan.",
};

export function VoucherDialog({
  voucher,
  onChange,
  onClose,
}: {
  voucher: VoucherResponse;
  onChange: (voucher: VoucherResponse) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = voucherState(voucher);
  const { label, icon: Icon } = STATE[state];
  const running = state === "live" || state === "scheduled";

  async function toggle() {
    if (busy) return;
    const wanted = running ? "INACTIVE" : "ACTIVE";
    setBusy(true);
    setError(null);
    try {
      onChange(await setVoucherStatus(voucher.id, wanted));
    } catch (caught) {
      const problem = toApiProblem(caught);
      // The answer may be lost while the work is done: ask what really happened.
      const current = await fetchVoucher(voucher.id).catch(() => null);
      if (current) onChange(current);
      if (current?.status !== wanted) {
        setError(
          current
            ? (problem.detail ?? problem.title)
            : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open || busy ? undefined : onClose())}
    >
      <DialogContent>
        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <DialogTitle className="break-words pr-10 text-2xl font-bold tracking-tight">
            {voucher.name}
          </DialogTitle>
          <div role="status" className="mt-2">
            <p className="flex items-center gap-2 font-semibold">
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </p>
            <p className="mt-1 text-sm text-ink-700">{EXPLAIN[state]}</p>
          </div>
          {voucher.description ? (
            <p className="mt-4 break-words">{voucher.description}</p>
          ) : null}
          <dl className="mt-4 border-t border-border tabular-nums">
            {[
              ["Kode", voucher.code],
              ["Harga", formatMoney(voucher.pointsCost, "A_POIN")],
              ...(voucher.discountAmount
                ? [
                    ["Potongan", formatMoney(voucher.discountAmount, "IDR")],
                    ["Belanja minimal", formatMoney(voucher.minSpend ?? 0, "IDR")],
                  ]
                : []),
              [
                "Sudah ditukar",
                `${formatNumber(voucher.totalQuota - voucher.remainingQuota)} dari ${formatNumber(voucher.totalQuota)}`,
              ],
              ["Mulai", formatDateTime(voucher.startsAt)],
              ["Berakhir", formatDateTime(voucher.endsAt)],
            ].map(([term, value]) => (
              <div
                key={term}
                className="flex min-h-11 items-center justify-between gap-4 border-b border-border py-2"
              >
                <dt>{term}</dt>
                <dd className="min-w-0 break-words text-right font-semibold">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {error ? (
            <Notice tone="danger" className="mt-4">
              {error}
            </Notice>
          ) : null}
        </div>
        {state === "empty" || state === "ended" ? null : (
          <div className="border-t border-border px-5 py-4 sm:px-6">
            <Button
              size="lg"
              variant={running ? "outline" : "default"}
              className="w-full"
              aria-busy={busy}
              onClick={() => void toggle()}
            >
              {busy
                ? "Menyimpan"
                : running
                  ? "Hentikan penukaran"
                  : "Aktifkan voucher"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
