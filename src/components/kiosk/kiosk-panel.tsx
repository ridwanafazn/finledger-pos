"use client";

import { useState } from "react";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import {
  cartCount,
  cartTotal,
  refreshPrices,
  removePaid,
  useCart,
} from "@/lib/cart";
import { formatMoney } from "@/lib/format";
import { useOpenPayment, type PaymentOutcome } from "@/lib/payment";
import type {
  OrderResponse,
  PageResponse,
  TransactionSummaryResponse,
} from "@/types/api";
import { Checkout } from "./checkout";
import { OpenPaymentPanel } from "./open-payment";
import { ProductGrid } from "./product-grid";
import { Receipt, type PointsState } from "./receipt";
import { VoucherSection } from "./voucher-section";

/** Points arrive asynchronously, so their journal is looked up a few times. */
const POINTS_CHECKS_MS = [500, 1_500, 3_000, 5_000, 12_000];

async function isRewarded(transactionId: string): Promise<boolean> {
  try {
    const { data } = await api.get<PageResponse<TransactionSummaryResponse>>(
      "/ledger/transactions",
      { params: { referenceType: "REWARD", size: 20 }, skipErrorToast: true },
    );
    return data.content.some(
      (item) => item.idempotencyKey === `REWARD-${transactionId}`,
    );
  } catch {
    return false;
  }
}

interface Paid {
  order: OrderResponse;
  points: PointsState;
  /** Items left in the cart; when that changes, a new purchase has begun. */
  remaining: number;
}

export function KioskPanel() {
  const { refresh } = useWalletContext();
  const lines = useCart();
  const count = cartCount(lines);
  const total = cartTotal(lines);
  const { payment, phase } = useOpenPayment();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [justInterrupted, setJustInterrupted] = useState(false);

  async function trackPoints(transactionId: string) {
    let points: PointsState = "late";
    for (const delay of POINTS_CHECKS_MS) {
      await new Promise((resolve) => window.setTimeout(resolve, delay));
      if (await isRewarded(transactionId)) {
        points = "credited";
        await refresh();
        break;
      }
    }
    setPaid((current) =>
      current?.order.paymentTransactionId === transactionId
        ? { ...current, points }
        : current,
    );
  }

  function handleOutcome(outcome: PaymentOutcome) {
    setJustInterrupted(outcome.kind === "unknown");
    setNotice(outcome.kind === "rejected" ? outcome.message : null);
    if (outcome.kind === "rejected" && outcome.errorCode === "PRICE_CHANGED") {
      setNotice("Harga berubah. Periksa total yang baru, lalu bayar lagi.");
      void refreshPrices();
    }
    if (outcome.kind !== "paid") return;

    const { order } = outcome;
    const earned = order.pointsEarned > 0;
    setPaid({
      order,
      points: earned ? "pending" : "none",
      remaining: cartCount(removePaid(order.items)),
    });
    void refresh();
    if (earned && order.paymentTransactionId) {
      void trackPoints(order.paymentTransactionId);
    }
  }

  function closeReceipt() {
    setPaid(null);
    setSheetOpen(false);
  }

  // While the first attempt runs, the cart stays visible with a busy button.
  const open = phase === "paying" ? null : payment;
  const receipt = !open && paid && count === paid.remaining ? paid : null;
  const title = open
    ? "Pembayaran belum pasti"
    : receipt
      ? "Transaksi selesai"
      : "Keranjang";
  const body = open ? (
    <OpenPaymentPanel
      payment={open}
      busy={phase === "checking"}
      takeFocus={justInterrupted}
      onOutcome={handleOutcome}
    />
  ) : receipt ? (
    <Receipt
      order={receipt.order}
      points={receipt.points}
      onDone={closeReceipt}
    />
  ) : (
    <Checkout notice={notice} onOutcome={handleOutcome} />
  );

  return (
    <div className="mx-auto max-w-7xl gap-8 px-4 pb-44 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:pb-12">
      <div>
        <ProductGrid />
        <VoucherSection />
      </div>

      <aside
        aria-label={title}
        className="sticky top-4 mt-4 hidden max-h-[calc(100dvh-2rem)] flex-col self-start rounded-lg border border-border lg:flex"
      >
        <h2 className="px-5 pb-2 pt-4 text-2xl font-bold tracking-tight">
          {title}
        </h2>
        {body}
      </aside>

      <p role="status" className="sr-only">
        {count > 0
          ? `Keranjang berisi ${count} barang, total ${formatMoney(total, "IDR")}`
          : ""}
      </p>

      {count > 0 || open ? (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="mx-auto flex min-h-13 w-full max-w-lg items-center justify-between gap-3 rounded-md bg-ink-900 px-4 font-bold text-white transition-colors duration-150 hover:bg-ink-700"
          >
            <span>
              {open ? "Pembayaran belum pasti" : `Keranjang, ${count} barang`}
            </span>
            <span className="tabular-nums">
              {formatMoney(open ? open.request.expectedTotal : total, "IDR")}
            </span>
          </button>
        </div>
      ) : null}

      <Dialog
        open={sheetOpen}
        onOpenChange={(next) => (next ? setSheetOpen(true) : closeReceipt())}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            // The cart button that opened the sheet is gone once the cart is empty.
            if (count > 0 || open) return;
            event.preventDefault();
            document.getElementById("konten")?.focus();
          }}
        >
          <DialogTitle className="px-5 pb-2 pr-14 pt-4 text-2xl font-bold tracking-tight">
            {title}
          </DialogTitle>
          {body}
        </DialogContent>
      </Dialog>
    </div>
  );
}
