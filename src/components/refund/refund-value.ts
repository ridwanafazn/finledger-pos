import { formatMoney } from "@/lib/format";

/** What the buyer gets back, in the money it was paid with. */
export function refundValue({ idr, points }: { idr: number; points: number }) {
  return [
    idr || !points ? formatMoney(idr, "IDR") : null,
    points ? formatMoney(points, "A_POIN") : null,
  ]
    .filter(Boolean)
    .join(" dan ");
}
