"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { formatMoney } from "@/lib/format";
import {
  cancelPayment,
  resumePayment,
  type OpenPayment,
  type PaymentOutcome,
} from "@/lib/payment";

/** Replaces the cart until the last payment has a definite answer. */
export function OpenPaymentPanel({
  payment,
  busy,
  takeFocus,
  onOutcome,
}: {
  payment: OpenPayment;
  busy: boolean;
  /** The payment became uncertain just now, rather than before a reload. */
  takeFocus: boolean;
  onOutcome: (outcome: PaymentOutcome) => void;
}) {
  const heading = useRef<HTMLParagraphElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    // The panel exists twice (sheet and sidebar); only the visible one counts.
    if (takeFocus && heading.current?.offsetParent) heading.current.focus();
  }, [takeFocus]);

  async function run(action: () => Promise<PaymentOutcome | null>) {
    setMessage(null);
    const outcome = await action();
    if (!outcome) return;
    if (outcome.kind === "unknown") setMessage(outcome.message);
    else onOutcome(outcome);
  }

  return (
    <div className="grid gap-4 overflow-y-auto px-5 pb-5" aria-busy={busy}>
      <div>
        <p
          ref={heading}
          tabIndex={-1}
          className="text-lg font-bold leading-snug outline-none"
        >
          Kami belum tahu apakah {formatMoney(payment.request.expectedTotal, "IDR")}{" "}
          sudah terbayar
        </p>
        <p className="mt-1.5 text-ink-700">
          Tekan Selesaikan pembayaran. Kalau tadi sudah masuk, Anda tidak
          ditagih lagi. Kalau belum, pembayaran diproses sekarang.
        </p>
      </div>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <div className="grid gap-2">
        <Button
          size="lg"
          aria-busy={busy}
          onClick={() => void run(resumePayment)}
        >
          {busy ? "Memeriksa pembayaran" : "Selesaikan pembayaran"}
        </Button>
        <Button
          variant="outline"
          size="lg"
          aria-busy={busy}
          onClick={() => void run(cancelPayment)}
        >
          Batalkan pembayaran
        </Button>
      </div>
    </div>
  );
}
