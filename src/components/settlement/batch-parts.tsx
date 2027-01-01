import { Ban, CircleCheck, Clock } from "lucide-react";
import { formatMoney, formatNumber } from "@/lib/format";
import type {
  SettlementPreviewResponse,
  SettlementResponse,
} from "@/types/api";

export const STATUS = {
  PENDING: { label: "Menunggu dibayar", icon: Clock },
  PAID: { label: "Sudah dibayar", icon: CircleCheck },
  CANCELLED: { label: "Dibatalkan", icon: Ban },
};

/** How the payout is worked out, from sales to what the store receives. */
export function Breakdown({
  batch,
}: {
  batch: SettlementPreviewResponse | SettlementResponse;
}) {
  const money = (amount: number) => formatMoney(amount, batch.currency);
  const minus = (amount: number) =>
    amount > 0 ? `−${money(amount)}` : money(0);
  return (
    <dl className="tabular-nums">
      {[
        ["Penjualan", money(batch.grossAmount)],
        ["Pengembalian", minus(batch.refundAmount)],
        [`Royalti atau fee ${formatNumber(batch.feePercent)}%`, minus(batch.feeAmount)],
      ].map(([label, value]) => (
        <div
          key={label}
          className="flex min-h-11 items-center justify-between gap-4 border-b border-border"
        >
          <dt>{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink-900 py-3">
        <dt className="font-bold">Dibayar ke toko</dt>
        <dd className="text-2xl font-extrabold">{money(batch.netAmount)}</dd>
      </div>
    </dl>
  );
}
