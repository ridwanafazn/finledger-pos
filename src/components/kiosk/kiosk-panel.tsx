"use client";

import { useState } from "react";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cartCount, cartTotal, clearCart, useCart } from "@/lib/cart";
import { formatMoney } from "@/lib/format";
import type { CheckoutResponse } from "@/types/api";
import { Checkout } from "./checkout";
import { ProductGrid } from "./product-grid";
import { Receipt, type PointsState } from "./receipt";
import { VoucherSection } from "./voucher-section";

/** Points arrive asynchronously, so the wallet is checked again a few times. */
const POINTS_CHECKS_MS = [1_500, 4_000, 9_000, 20_000];
const POINTS_LATE_MS = 22_000;

interface Paid {
  result: CheckoutResponse;
  /** Points balance once the reward is in; null when it cannot be known. */
  target: number | null;
  /** Wallet version at payment; anything newer was fetched afterwards. */
  walletVersion: number;
  late: boolean;
}

export function KioskPanel() {
  const { points, version, refresh } = useWalletContext();
  const lines = useCart();
  const count = cartCount(lines);
  const total = cartTotal(lines);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);

  function handlePaid(result: CheckoutResponse, pointsUsed: number) {
    const earned = result.pointsEarned ?? 0;
    setPaid({
      result,
      target: points ? points.balance - pointsUsed + earned : null,
      walletVersion: version,
      late: false,
    });
    clearCart();
    void refresh();
    if (earned > 0) {
      POINTS_CHECKS_MS.forEach((delay) =>
        window.setTimeout(() => void refresh(), delay),
      );
      window.setTimeout(
        () =>
          setPaid((current) =>
            current?.result.transactionId === result.transactionId
              ? { ...current, late: true }
              : current,
          ),
        POINTS_LATE_MS,
      );
    }
  }

  function pointsState(paid: Paid): PointsState {
    const { result, target, walletVersion, late } = paid;
    if (!result.pointsEarned) return "none";
    // The balance from before the payment can already be above the target.
    const refreshed = version > walletVersion;
    if (refreshed && target !== null && points && points.balance >= target) {
      return "credited";
    }
    return late ? "late" : "pending";
  }

  function closeReceipt() {
    setPaid(null);
    setSheetOpen(false);
  }

  // A new cart replaces the last receipt.
  const receipt = paid && count === 0 ? paid : null;
  const title = receipt ? "Transaksi selesai" : "Keranjang";
  const body = receipt ? (
    <Receipt
      result={receipt.result}
      points={pointsState(receipt)}
      onDone={closeReceipt}
    />
  ) : (
    <Checkout onPaid={handlePaid} />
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

      {count > 0 ? (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="mx-auto flex min-h-13 w-full max-w-lg items-center justify-between gap-3 rounded-md bg-ink-900 px-4 font-bold text-white transition-colors duration-150 hover:bg-ink-700"
          >
            <span>Keranjang, {count} barang</span>
            <span className="tabular-nums">{formatMoney(total, "IDR")}</span>
          </button>
        </div>
      ) : null}

      <Dialog
        open={sheetOpen}
        onOpenChange={(open) => (open ? setSheetOpen(true) : closeReceipt())}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            // The cart button that opened the sheet is gone once the cart is empty.
            if (count > 0) return;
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
