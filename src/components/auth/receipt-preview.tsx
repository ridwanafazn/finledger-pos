import type { CSSProperties } from "react";
import { Check, Lock } from "lucide-react";
import { formatMoney, formatNumber } from "@/lib/format";

const ITEMS = [
  { name: "Beras Pandan Wangi 5 kg", price: 72_000 },
  { name: "Minyak Goreng Sawit 2 L", price: 38_500 },
];

const TOTAL = ITEMS.reduce((sum, item) => sum + item.price, 0);
const POINTS = 5_000;
const IDR = TOTAL - POINTS;

const JOURNAL = [
  { account: "Dompet IDR", side: "Debit", value: formatMoney(IDR, "IDR") },
  {
    account: "Dompet A-Poin",
    side: "Debit",
    value: `${formatNumber(POINTS)} poin`,
  },
  { account: "Merchant", side: "Kredit", value: formatMoney(TOTAL, "IDR") },
] as const;

function delay(ms: number): CSSProperties {
  return { "--rise-delay": `${ms}ms` } as CSSProperties;
}

/**
 * Static illustration of what the app does: one checkout paid with IDR and
 * A-Poin, and the balanced double-entry journal it leaves behind. Decorative,
 * so it is hidden from assistive technology.
 */
export function ReceiptPreview() {
  return (
    <div
      aria-hidden="true"
      className="w-full max-w-[26rem] rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_18px_40px_-20px_rgb(0_0_0/0.18)]"
    >
      <div
        className="animate-rise flex items-center justify-between"
        style={delay(240)}
      >
        <p className="text-[13px] font-bold text-ink-900">Struk belanja</p>
        <span className="rounded-full bg-credit/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
          Lunas
        </span>
      </div>

      <ul className="mt-4 space-y-2.5">
        {ITEMS.map((item, index) => (
          <li
            key={item.name}
            className="animate-rise flex items-baseline justify-between gap-4 text-[13px]"
            style={delay(320 + index * 70)}
          >
            <span className="text-ink-700">{item.name}</span>
            <span className="font-semibold tabular-nums text-ink-900">
              {formatMoney(item.price, "IDR")}
            </span>
          </li>
        ))}
      </ul>

      <div
        className="animate-rise mt-4 space-y-1.5 border-t border-dashed border-border pt-4 text-[12px]"
        style={delay(480)}
      >
        <div className="flex justify-between text-ink-500">
          <span>Dibayar dengan A-Poin</span>
          <span className="font-medium tabular-nums text-ink-700">
            {formatNumber(POINTS)} poin
          </span>
        </div>
        <div className="flex justify-between text-ink-500">
          <span>Dibayar dengan saldo IDR</span>
          <span className="font-medium tabular-nums text-ink-700">
            {formatMoney(IDR, "IDR")}
          </span>
        </div>
      </div>

      <div
        className="animate-rise mt-4 rounded-xl bg-surface-muted p-3.5"
        style={delay(560)}
      >
        <p className="text-[11px] font-semibold text-ink-500">Jurnal ledger</p>
        <ul className="mt-2.5 space-y-2">
          {JOURNAL.map((line) => (
            <li
              key={line.account}
              className="flex items-center justify-between gap-3 text-[12px]"
            >
              <span className="flex items-center gap-2 text-ink-700">
                <span
                  className={
                    line.side === "Debit"
                      ? "w-11 rounded-md bg-debit/10 px-1.5 py-0.5 text-center text-[10px] font-bold text-rose-700"
                      : "w-11 rounded-md bg-credit/10 px-1.5 py-0.5 text-center text-[10px] font-bold text-emerald-700"
                  }
                >
                  {line.side}
                </span>
                {line.account}
              </span>
              <span className="font-semibold tabular-nums text-ink-900">
                {line.value}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <Check className="size-3.5" strokeWidth={3} />
            Debit sama dengan kredit
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink-500">
            <Lock className="size-3" />
            Tercatat permanen
          </span>
        </div>
      </div>
    </div>
  );
}
