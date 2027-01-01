"use client";

import { useState } from "react";
import { JournalPanel } from "@/components/journal/journal-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatMoney } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { cancelBatch, fetchBatch, payBatch } from "@/lib/settlement";
import type { SettlementResponse } from "@/types/api";
import { Breakdown, STATUS } from "./batch-parts";

const ACTIONS = {
  pay: {
    ask: (batch: SettlementResponse) =>
      `Bayar ${formatMoney(batch.netAmount, batch.currency)} ke ${batch.merchantId}? Pembayaran tidak bisa dibatalkan dari sini.`,
    confirm: "Ya, bayar",
    busy: "Membayar",
    result: "PAID",
  },
  cancel: {
    ask: () => "Batalkan batch ini? Periodenya bisa dihitung ulang nanti.",
    confirm: "Ya, batalkan",
    busy: "Membatalkan",
    result: "CANCELLED",
  },
} as const;

export function BatchDialog({
  batch,
  onChange,
  onClose,
}: {
  batch: SettlementResponse | null;
  onChange: (batch: SettlementResponse) => void;
  onClose: () => void;
}) {
  const [action, setAction] = useState<keyof typeof ACTIONS | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** One key for this batch, so a repeated attempt cannot pay twice. */
  const [payKey] = useState(newIdempotencyKey);

  if (!batch) return null;
  const { label, icon: Icon } = STATUS[batch.status];

  async function run(kind: keyof typeof ACTIONS, id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChange(
        kind === "pay" ? await payBatch(id, payKey) : await cancelBatch(id),
      );
      setAction(null);
    } catch (caught) {
      const problem = toApiProblem(caught);
      // The answer may be lost while the work is done: ask what really happened.
      const current = await fetchBatch(id).catch(() => null);
      if (current) onChange(current);
      if (current && current.status !== "PENDING") setAction(null);
      if (current?.status !== ACTIONS[kind].result) {
        setError(
          current
            ? problem.errorCode === "BALANCE_INSUFFICIENT"
              ? "Saldo toko kurang karena ada pengembalian setelah periode ini. Batalkan batch ini, lalu hitung lagi supaya pengembaliannya ikut dipotong. Pengembalian yang baru terjadi bisa dihitung setelah dua menit."
              : (problem.detail ?? problem.title)
            : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; batch ini tidak akan dibayar dua kali.",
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
          <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
            Batch {batch.merchantId}
          </DialogTitle>
          <p className="mt-2 flex items-center gap-2 font-semibold">
            <Icon aria-hidden="true" className="size-5" />
            <span role="status">{label}</span>
          </p>
          <p className="mb-3 mt-1 text-sm text-ink-700">
            {formatDateTime(batch.periodStart)} sampai{" "}
            {formatDateTime(batch.periodEnd)}, {batch.itemCount} transaksi.
          </p>
          <Breakdown batch={batch} />
          {batch.status === "PENDING" && batch.feeAmount > 0 ? (
            <p className="mt-3 text-sm text-ink-700">
              Saat batch dibayar, royalti atau fee dicatat sebagai pendapatan Kiosq.
            </p>
          ) : null}

          {error ? (
            <Notice tone="danger" className="mt-4">
              {error}
            </Notice>
          ) : null}

          {batch.payoutTransactionId ? (
            <div className="mt-6">
              <h3 className="mb-3 text-lg font-bold">Jurnal pencairan</h3>
              <JournalPanel transactionId={batch.payoutTransactionId} />
            </div>
          ) : null}
        </div>

        {batch.status === "PENDING" ? (
          <div className="border-t border-border px-5 py-4 sm:px-6">
            {action ? (
              <p id="confirm" className="mb-3 font-semibold">
                {ACTIONS[action].ask(batch)}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              {action ? (
                <>
                  <Button
                    key="back"
                    autoFocus
                    variant="outline"
                    size="lg"
                    aria-describedby="confirm"
                    disabled={busy}
                    onClick={() => setAction(null)}
                  >
                    Kembali
                  </Button>
                  <Button
                    key="confirm"
                    size="lg"
                    aria-describedby="confirm"
                    aria-busy={busy}
                    onClick={() => void run(action, batch.id)}
                  >
                    {busy ? ACTIONS[action].busy : ACTIONS[action].confirm}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    key="cancel"
                    variant="outline"
                    size="lg"
                    onClick={() => setAction("cancel")}
                  >
                    Batalkan batch
                  </Button>
                  <Button key="pay" size="lg" onClick={() => setAction("pay")}>
                    Bayar ke toko
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
