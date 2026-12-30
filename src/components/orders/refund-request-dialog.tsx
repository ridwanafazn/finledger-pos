"use client";

import { useState } from "react";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toApiProblem } from "@/lib/api";
import { newIdempotencyKey } from "@/lib/idempotency";
import { requestRefund, returnable } from "@/lib/orders";
import type { OrderResponse } from "@/types/api";

export function RefundRequestDialog({
  order,
  onDone,
  onClose,
}: {
  order: OrderResponse;
  onDone: () => void;
  onClose: () => void;
}) {
  const [items] = useState(() => returnable(order));
  const [quantities, setQuantities] = useState<Record<string, number>>(
    // With one kind of goods there is nothing to choose but the amount.
    items.length === 1 ? { [items[0].sku]: items[0].left } : {},
  );
  const [reason, setReason] = useState("");
  /** Belongs to one request: the backend refuses a key with other content. */
  const [key, setKey] = useState(newIdempotencyKey);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ reason?: string; form?: string }>({});

  async function submit() {
    const chosen = Object.entries(quantities)
      .filter(([, quantity]) => quantity > 0)
      .map(([sku, quantity]) => ({ sku, quantity }));
    if (!chosen.length) {
      setErrors({ form: "Pilih jumlah barang yang dikembalikan." });
      return;
    }
    if (!reason.trim()) {
      setErrors({ reason: "Tulis alasannya dulu." });
      document.getElementById("refund-reason")?.focus();
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await requestRefund(order.id, { reason: reason.trim(), items: chosen }, key);
      onDone();
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setErrors({
        form:
          status >= 400 && status < 500
            ? (detail ?? title)
            : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Kirim lagi; pengajuan yang sama tidak akan tercatat dua kali.",
      });
      setBusy(false);
    }
  }

  return (
    <FormDialog
      title="Ajukan pengembalian"
      error={errors.form}
      busy={busy}
      submit="Kirim pengajuan"
      onSubmit={submit}
      onClose={onClose}
    >
      <p>Admin memeriksa dulu. Setelah disetujui, uang dan poin kembali ke dompet Anda.</p>
      {items.map((item) => (
        <Field key={item.sku} id={`refund-${item.sku}`} label={item.name}>
          {(props) => (
            <Select
              {...props}
              value={quantities[item.sku] ?? 0}
              onChange={(event) => {
                const quantity = Number(event.target.value);
                setQuantities((current) => ({ ...current, [item.sku]: quantity }));
                setKey(newIdempotencyKey());
              }}
            >
              {Array.from({ length: item.left + 1 }, (_, quantity) => (
                <option key={quantity} value={quantity}>
                  {quantity ? `${quantity} dari ${item.left}` : "Tidak dikembalikan"}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ))}
      <Field
        id="refund-reason"
        label="Alasan"
        hint="Misalnya kemasan rusak atau barang salah."
        error={errors.reason}
      >
        {(props) => (
          <Input
            {...props}
            autoComplete="off"
            maxLength={255}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setKey(newIdempotencyKey());
              setErrors({});
            }}
          />
        )}
      </Field>
    </FormDialog>
  );
}
