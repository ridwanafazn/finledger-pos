"use client";

import { useState } from "react";
import { Field, FormDialog, saveProblem } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { toApiProblem } from "@/lib/api";
import { openStock } from "@/lib/stock";
import type { LocationResponse } from "@/types/api";

export function OpeningDialog({
  place,
  onSaved,
  onClose,
}: {
  place: LocationResponse;
  onSaved: (sku: string) => void;
  onClose: () => void;
}) {
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("");
  const [errors, setErrors] = useState<{
    sku?: string;
    quantity?: string;
    form?: string;
  }>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const next = {
      sku: sku.trim() ? undefined : "Isi SKU barangnya.",
      quantity: Number(quantity) > 0 ? undefined : "Isi jumlah lebih dari 0.",
    };
    setErrors(next);
    if (next.sku || next.quantity) {
      document
        .getElementById(next.sku ? "opening-sku" : "opening-quantity")
        ?.focus();
      return;
    }
    setBusy(true);
    try {
      await openStock(place.id, sku.trim(), Number(quantity));
      onSaved(sku.trim());
    } catch (caught) {
      setErrors({ form: saveProblem(toApiProblem(caught)) });
      setBusy(false);
    }
  }

  return (
    <FormDialog
      title="Isi stok awal"
      error={errors.form}
      busy={busy}
      submit="Catat stok awal"
      onSubmit={save}
      onClose={onClose}
    >
      <p className="text-sm text-ink-700">
        Untuk barang yang baru mulai dijual di {place.name}. Hanya sekali per
        barang, dan tercatat permanen.
      </p>
      <Field
        id="opening-sku"
        label="SKU"
        error={errors.sku}
        hint="Lihat di halaman Produk. Paket tidak punya stok sendiri."
      >
        {(props) => (
          <Input
            {...props}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={sku}
            onChange={(event) => setSku(event.target.value.toLowerCase())}
          />
        )}
      </Field>
      <Field id="opening-quantity" label="Jumlah" error={errors.quantity}>
        {(props) => (
          <Input
            {...props}
            inputMode="numeric"
            autoComplete="off"
            maxLength={7}
            value={quantity}
            onChange={(event) =>
              setQuantity(event.target.value.replace(/\D/g, ""))
            }
          />
        )}
      </Field>
    </FormDialog>
  );
}
