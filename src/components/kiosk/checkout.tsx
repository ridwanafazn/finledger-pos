"use client";

import { useId, useState } from "react";
import { Minus, Plus, ShoppingBasket } from "lucide-react";
import { useWalletContext } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { useCoupons } from "@/hooks/use-coupons";
import { useIsAdmin } from "@/hooks/use-session";
import { cartTotal, changeQty, MAX_QTY, useCart } from "@/lib/cart";
import { formatMoney, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { pay, useOpenPayment, type PaymentOutcome } from "@/lib/payment";
import { useStoredStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Fulfillment } from "@/types/api";
import { ProductPhoto } from "./product-photo";

/** Mirrors the backend rule: 1 point per Rp1.000 paid with IDR. */
const IDR_PER_POINT = 1_000;

const RECEIVE: Array<{ id: Fulfillment; label: string }> = [
  { id: "PICKUP", label: "Ambil di toko" },
  { id: "DELIVERY", label: "Antar ke alamat" },
];

const CHOICE =
  "relative flex min-h-13 flex-col items-center justify-center rounded-md border border-control px-1 text-center text-sm font-semibold leading-tight transition-colors duration-150 hover:border-ink-900 has-checked:border-ink-900 has-checked:bg-label has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus";

type PointsChoice = "none" | "half" | "all" | "custom";

function parseAmount(value: string): number {
  return Number(value.replace(/\D/g, "")) || 0;
}

function SummaryRow({
  label,
  value,
  swatch,
}: {
  label: string;
  value: string;
  swatch?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className="flex items-center gap-2 text-sm">
        {swatch ? (
          <span
            aria-hidden="true"
            className={cn("size-3 rounded-sm", swatch)}
          />
        ) : null}
        {label}
      </dt>
      <dd className="font-bold tabular-nums">{value}</dd>
    </div>
  );
}

export function Checkout({
  notice,
  onOutcome,
}: {
  /** Why the previous payment did not go through. */
  notice: string | null;
  onOutcome: (outcome: PaymentOutcome) => void;
}) {
  const id = useId();
  const lines = useCart();
  const wallet = useWalletContext();
  const store = useStoredStore();
  const admin = useIsAdmin();
  const coupons = useCoupons(wallet.points?.balance);
  const [couponId, setCouponId] = useState("");
  const [receive, setReceive] = useState<Fulfillment>("PICKUP");
  const [address, setAddress] = useState("");
  const [addressMissing, setAddressMissing] = useState(false);
  const subtotal = cartTotal(lines);
  // Taking goods out can push the cart under the minimum of the chosen voucher.
  const coupon = coupons.find(
    (item) => item.id === couponId && item.minSpend <= subtotal,
  );
  const discount = coupon?.discountAmount ?? 0;
  const total = subtotal - discount;
  const idrBalance = wallet.idr?.balance ?? 0;
  const pointsBalance = wallet.points?.balance ?? 0;

  const [choice, setChoice] = useState<PointsChoice>("none");
  const [custom, setCustom] = useState("");
  const submitting = useOpenPayment().phase === "paying";

  // The points balance can be negative after a refund.
  const maxPoints = Math.max(0, Math.min(total, Math.floor(pointsBalance)));
  const half = Math.floor(maxPoints / 2);
  const points = {
    none: 0,
    half,
    all: maxPoints,
    custom: Math.min(parseAmount(custom), maxPoints),
  }[choice];
  const idr = total - points;
  const insufficient = Boolean(wallet.idr) && idr > idrBalance;
  const canPay =
    !admin && Boolean(store) && total > 0 && Boolean(wallet.idr) && !insufficient;

  async function handlePay() {
    if (!canPay || !store || submitting) return;
    const delivery = receive === "DELIVERY";
    if (delivery && !address.trim()) {
      setAddressMissing(true);
      document.getElementById(`${id}-address`)?.focus();
      return;
    }
    onOutcome(
      await pay({
        key: newIdempotencyKey(),
        request: {
          locationId: store.id,
          fulfillment: receive,
          deliveryAddress: delivery ? address.trim() : undefined,
          voucherRedemptionId: coupon?.id,
          expectedTotal: total,
          items: lines.map(({ product, qty }) => ({
            sku: product.sku,
            quantity: qty,
          })),
        },
        tender: { idr, points },
      }),
    );
  }

  if (lines.length === 0) {
    return (
      <div className="grid gap-3 px-5 pb-6">
        {notice ? <Notice tone="danger">{notice}</Notice> : null}
        <p className="flex items-center gap-3.5 text-ink-700">
          <ShoppingBasket aria-hidden="true" className="size-9 shrink-0" />
          Belum ada barang. Tekan Tambah pada produk yang ingin dibeli.
        </p>
      </div>
    );
  }

  const options: Array<{ id: PointsChoice; label: string; detail?: string }> = [
    { id: "none", label: "Tidak" },
    { id: "half", label: "Separuh", detail: formatNumber(half) },
    { id: "all", label: "Semua", detail: formatNumber(maxPoints) },
    { id: "custom", label: "Atur" },
  ];

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        <ul>
          {lines.map(({ product, qty }) => (
            <li
              key={product.sku}
              className="flex items-center gap-2 border-b border-border py-2.5"
            >
              <ProductPhoto
                product={product}
                sizes="48px"
                className="mr-1 size-12 rounded-md"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight">
                  {product.name}
                </p>
                <p className="text-xs text-ink-500">
                  {formatMoney(product.price, "IDR")}, {product.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => changeQty(product.sku, -1)}
                aria-label={
                  qty === 1
                    ? `Hapus ${product.name}`
                    : `Kurangi ${product.name}`
                }
                className="grid size-11 place-items-center rounded-md border border-control transition-colors duration-150 hover:border-ink-900 hover:bg-surface-muted"
              >
                <Minus aria-hidden="true" className="size-4" />
              </button>
              <span className="w-6 text-center font-bold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => changeQty(product.sku, 1)}
                disabled={qty >= MAX_QTY}
                aria-label={`Tambah ${product.name}`}
                className="grid size-11 place-items-center rounded-md border border-control transition-colors duration-150 hover:border-ink-900 hover:bg-surface-muted"
              >
                <Plus aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>

        <fieldset className="mt-5">
          <legend className="text-lg font-bold">Cara terima</legend>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {RECEIVE.map((option) => (
              <label key={option.id} className={CHOICE}>
                <input
                  type="radio"
                  name={`${id}-receive`}
                  checked={receive === option.id}
                  onChange={() => setReceive(option.id)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
          {receive === "DELIVERY" ? (
            <div className="mt-3">
              <Label htmlFor={`${id}-address`}>Alamat pengantaran</Label>
              <Input
                id={`${id}-address`}
                autoComplete="street-address"
                maxLength={255}
                value={address}
                aria-invalid={addressMissing || undefined}
                aria-describedby={`${id}-address-hint`}
                onChange={(event) => {
                  setAddress(event.target.value);
                  setAddressMissing(false);
                }}
                className="my-1.5"
              />
              <Hint
                id={`${id}-address-hint`}
                error={addressMissing ? "Isi alamatnya dulu." : undefined}
              >
                Nama jalan, nomor rumah, dan patokannya.
              </Hint>
            </div>
          ) : null}
        </fieldset>

        {coupons.length ? (
          <div className="mt-5">
            <Label htmlFor={`${id}-coupon`} className="text-lg font-bold">
              Pakai voucher
            </Label>
            <div className="mt-2">
              <Select
                id={`${id}-coupon`}
                value={coupon ? couponId : ""}
                onChange={(event) => setCouponId(event.target.value)}
              >
                <option value="">Tanpa voucher</option>
                {coupons.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.minSpend > subtotal}
                  >
                    {item.name}
                    {item.minSpend > subtotal
                      ? `, belanja minimal ${formatMoney(item.minSpend, "IDR")}`
                      : ""}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ) : null}

        <fieldset className="mt-5" disabled={maxPoints === 0}>
          <legend className="text-lg font-bold">Pakai A-Poin</legend>
          {maxPoints === 0 ? (
            <p className="text-sm text-ink-700">
              Belum ada A-Poin yang bisa dipakai.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {options.map((option) => (
                <label
                  key={option.id}
                  className={CHOICE}
                >
                  <input
                    type="radio"
                    name={`${id}-points`}
                    checked={choice === option.id}
                    onChange={() => setChoice(option.id)}
                    className="sr-only"
                  />
                  {option.label}
                  {option.detail ? (
                    <span className="text-xs font-normal tabular-nums">
                      {option.detail}
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
          )}
          {choice === "custom" && maxPoints > 0 ? (
            <div className="mt-3">
              <Label htmlFor={`${id}-custom`}>
                Jumlah poin, maksimal {formatNumber(maxPoints)}
              </Label>
              <Input
                id={`${id}-custom`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={custom}
                onChange={(event) => {
                  const next = Math.min(
                    parseAmount(event.target.value),
                    maxPoints,
                  );
                  setCustom(next ? formatNumber(next) : "");
                }}
                className="mt-1.5 tabular-nums"
              />
            </div>
          ) : null}
        </fieldset>

        <dl className="mb-5 mt-4">
          {discount ? (
            <SummaryRow
              label="Potongan voucher"
              value={`−${formatMoney(discount, "IDR")}`}
            />
          ) : null}
          <SummaryRow
            label="Dari saldo"
            value={formatMoney(idr, "IDR")}
            swatch="bg-idr"
          />
          <SummaryRow
            label="Dari A-Poin"
            value={formatMoney(points, "A_POIN")}
            swatch="bg-poin"
          />
          <SummaryRow
            label="Poin yang didapat"
            value={formatMoney(Math.floor(idr / IDR_PER_POINT), "A_POIN")}
          />
        </dl>
      </div>

      <div className="border-t border-border px-5 py-4">
        {admin ? (
          <Notice tone="danger" className="mb-3">
            Akun admin tidak bisa belanja. Masuk sebagai Customer.
          </Notice>
        ) : null}
        {insufficient && !admin ? (
          <Notice tone="danger" className="mb-3">
            Saldo kurang {formatMoney(idr - idrBalance, "IDR")}. Kurangi barang
            {points < maxPoints ? " atau pakai lebih banyak A-Poin" : ""}.
          </Notice>
        ) : null}
        {notice ? (
          <Notice tone="danger" className="mb-3">
            {notice}
          </Notice>
        ) : null}
        <Button
          size="lg"
          className="w-full tabular-nums"
          onClick={handlePay}
          disabled={!canPay}
          aria-busy={submitting}
        >
          {submitting
            ? "Memproses pembayaran"
            : `Bayar ${formatMoney(total, "IDR")}`}
        </Button>
      </div>
    </>
  );
}
