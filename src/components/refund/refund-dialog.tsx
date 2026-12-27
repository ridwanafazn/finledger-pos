"use client";

import { useState } from "react";
import { JournalPanel } from "@/components/journal/journal-panel";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { fetchRefundId, refundPayment } from "@/lib/refund";
import type { TransactionSummaryResponse } from "@/types/api";

export function RefundDialog({
  payment,
  onRefunded,
  onClose,
}: {
  payment: TransactionSummaryResponse;
  onRefunded: () => void;
  onClose: () => void;
}) {
  const { refresh } = useWalletContext();
  const [refundId, setRefundId] = useState(payment.reversedById ?? null);
  const [points, setPoints] = useState(0);
  const [reason, setReason] = useState("");
  /** Belongs to one reason: the backend refuses a key with other content. */
  const [key, setKey] = useState(newIdempotencyKey);
  const [missing, setMissing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function finish(id: string) {
    setRefundId(id);
    setAsking(false);
    onRefunded();
    // An admin shops with the demo wallet, so the header may change too.
    void refresh();
  }

  function handleAsk(event: React.FormEvent) {
    event.preventDefault();
    if (!reason.trim()) {
      setMissing(true);
      document.getElementById("reason")?.focus();
      return;
    }
    setAsking(true);
  }

  async function handleRefund() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const refund = await refundPayment(payment.id, reason.trim(), key);
      setPoints(refund.pointsRevoked ?? 0);
      finish(refund.reversalTransactionId);
    } catch (caught) {
      const problem = toApiProblem(caught);
      // The answer may be lost while the work is done: ask what really happened.
      const current = await fetchRefundId(payment.id).catch(() => undefined);
      if (current) finish(current);
      else {
        setError(
          current === null
            ? (problem.detail ?? problem.title)
            : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; belanja ini tidak akan dikembalikan dua kali.",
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
        <form
          noValidate
          className="flex min-h-0 flex-col"
          onSubmit={handleAsk}
        >
          <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
            <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
              Belanja {formatMoney(payment.totalAmount, "IDR")}
            </DialogTitle>
            <p className="mt-1 break-words text-sm text-ink-700">
              {payment.payerId}, {formatDateTime(payment.createdAt)}
            </p>
            {refundId ? (
              <Notice tone="ok" className="mt-4">
                Belanja ini sudah dikembalikan.
                {points > 0
                  ? ` ${formatNumber(points)} poin dari belanja ini ikut ditarik.`
                  : null}
              </Notice>
            ) : null}
            <h3 className="mb-3 mt-5 text-lg font-bold">
              {refundId ? "Jurnal pengembalian" : "Jurnal belanja"}
            </h3>
            <JournalPanel transactionId={refundId ?? payment.id} />
            {refundId ? null : (
              <div className="mt-5 grid gap-1.5">
                <Label htmlFor="reason">Alasan pengembalian</Label>
                <Input
                  id="reason"
                  autoComplete="off"
                  maxLength={255}
                  disabled={asking}
                  value={reason}
                  aria-invalid={missing || undefined}
                  aria-describedby="reason-hint"
                  onChange={(event) => {
                    setReason(event.target.value);
                    setKey(newIdempotencyKey());
                    setMissing(false);
                    setError(null);
                  }}
                />
                <Hint
                  id="reason-hint"
                  error={missing ? "Tulis alasannya dulu." : undefined}
                >
                  Ikut tersimpan di jurnal pengembalian.
                </Hint>
              </div>
            )}
            {error ? (
              <Notice tone="danger" className="mt-4">
                {error}
              </Notice>
            ) : null}
          </div>

          {refundId ? null : (
            <div className="border-t border-border px-5 py-4 sm:px-6">
              {asking ? (
                <>
                  <p id="confirm" className="mb-3 font-semibold">
                    Kembalikan seluruh pembayaran ini ke {payment.payerId}? Poin
                    dari belanja ini ikut ditarik, walau sudah terpakai. Tidak
                    bisa dibatalkan.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      key="back"
                      autoFocus
                      type="button"
                      variant="outline"
                      size="lg"
                      aria-describedby="confirm"
                      disabled={busy}
                      onClick={() => setAsking(false)}
                    >
                      Kembali
                    </Button>
                    <Button
                      key="confirm"
                      type="button"
                      size="lg"
                      aria-describedby="confirm"
                      aria-busy={busy}
                      onClick={() => void handleRefund()}
                    >
                      {busy ? "Mengembalikan" : "Ya, kembalikan"}
                    </Button>
                  </div>
                </>
              ) : (
                <Button key="ask" type="submit" size="lg" className="w-full">
                  Kembalikan pembayaran
                </Button>
              )}
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
