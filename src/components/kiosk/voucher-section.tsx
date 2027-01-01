"use client";

import { useState } from "react";
import { Ticket } from "lucide-react";
import { toast } from "sonner";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { useVouchers } from "@/hooks/use-vouchers";
import { api, toApiProblem } from "@/lib/api";
import { getWalletOwnerId } from "@/lib/auth";
import { formatMoney, formatNumber } from "@/lib/format";
import type { VoucherRedemptionResponse, VoucherResponse } from "@/types/api";

/** Hidden while there is nothing to redeem, so it never pushes the shelf away. */
export function VoucherSection() {
  const { vouchers, refresh } = useVouchers();
  const { points, refresh: refreshWallet } = useWalletContext();
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<Set<string>>(new Set());
  const balance = points?.balance ?? 0;

  async function handleRedeem(voucher: VoucherResponse) {
    if (redeemingId) return;
    setRedeemingId(voucher.id);
    try {
      const { data } = await api.post<VoucherRedemptionResponse>(
        `/vouchers/${voucher.id}/redeem`,
        { ownerId: getWalletOwnerId() },
      );
      toast.success("Voucher berhasil ditukar", {
        description: `${data.voucherCode}, sisa kuota ${data.remainingQuota}`,
      });
      setRedeemed((current) => new Set(current).add(voucher.id));
      await Promise.all([refresh(), refreshWallet()]);
    } catch (caught) {
      // One redemption per account: remember a refusal from an earlier visit.
      if (toApiProblem(caught).errorCode === "CONFLICT") {
        setRedeemed((current) => new Set(current).add(voucher.id));
      }
      // The Axios interceptor already shows the RFC 7807 problem toast.
    } finally {
      setRedeemingId(null);
    }
  }

  function actionLabel(voucher: VoucherResponse): string | null {
    if (redeemed.has(voucher.id)) return "Sudah ditukar";
    if (voucher.remainingQuota <= 0) return "Habis";
    if (voucher.pointsCost > balance) {
      return `Kurang ${formatNumber(voucher.pointsCost - balance)} poin`;
    }
    return null;
  }

  if (vouchers.length === 0) return null;

  return (
    <section aria-labelledby="voucher-heading" className="mt-10">
      <h2 id="voucher-heading" className="text-2xl font-bold tracking-tight">
        Tukar A-Poin
      </h2>
      <ul className="mt-2">
        {vouchers.map((voucher) => {
          const blocked = actionLabel(voucher);
          const busy = redeemingId === voucher.id;
          return (
            <li
              key={voucher.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3"
            >
              <Ticket aria-hidden="true" className="size-7 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold">{voucher.name}</p>
                {voucher.description ? (
                  <p className="break-words text-sm">{voucher.description}</p>
                ) : null}
                {voucher.discountAmount ? (
                  <p className="text-sm">
                    Potongan {formatMoney(voucher.discountAmount, "IDR")} untuk
                    belanja minimal {formatMoney(voucher.minSpend ?? 0, "IDR")}
                  </p>
                ) : null}
                <p className="text-sm text-ink-500">
                  {formatMoney(voucher.pointsCost, "A_POIN")}, sisa{" "}
                  {voucher.remainingQuota} dari {voucher.totalQuota}
                </p>
                {redeemed.has(voucher.id) ? (
                  <p role="status" className="break-words font-semibold">
                    {voucher.discountAmount
                      ? "Sudah milik Anda. Pilih di keranjang saat membayar."
                      : `Kode Anda: ${voucher.code}`}
                  </p>
                ) : null}
              </div>
              <Button
                variant="outline"
                disabled={blocked !== null}
                aria-busy={busy}
                aria-label={`${blocked ?? "Tukar"}, ${voucher.name}`}
                onClick={() => handleRedeem(voucher)}
              >
                {busy ? "Menukar" : (blocked ?? "Tukar")}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
