"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ProductPhoto } from "@/components/kiosk/product-photo";
import { Button } from "@/components/ui/button";
import { Field, FormDialog, saveProblem } from "@/components/ui/form-dialog";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toApiProblem } from "@/lib/api";
import {
  CATEGORIES,
  createProduct,
  updateProduct,
  validateProduct,
  type ProductErrors,
  type ProductForm,
} from "@/lib/catalog";
import type { ProductResponse } from "@/types/api";

const EMPTY: ProductForm = {
  sku: "",
  name: "",
  category: CATEGORIES[0],
  unit: "",
  price: "",
  imageUrl: "",
  imageFit: "COVER",
  status: "ACTIVE",
  parts: [],
};
const NEW_PART = { sku: "", quantity: "1" };
const ORDER = ["sku", "name", "unit", "price"] as const;

/** Makes a product or bundle, or changes the given one. */
export function ProductDialog({
  product,
  bundle = false,
  onSaved,
  onClose,
}: {
  product?: ProductResponse;
  bundle?: boolean;
  onSaved: (product: ProductResponse) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<ProductForm>(
    product
      ? {
          ...product,
          price: String(product.price),
          imageUrl: product.imageUrl ?? "",
          parts: [],
        }
      : { ...EMPTY, parts: bundle ? [NEW_PART, NEW_PART] : [] },
  );
  const [errors, setErrors] = useState<ProductErrors>({});
  const [busy, setBusy] = useState(false);

  const set = (next: Partial<ProductForm>) =>
    setForm((current) => ({ ...current, ...next }));
  const setPart = (index: number, next: Partial<typeof NEW_PART>) =>
    set({
      parts: form.parts.map((part, position) =>
        position === index ? { ...part, ...next } : part,
      ),
    });

  async function save() {
    const invalid = validateProduct(form, bundle);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const first = ORDER.find((name) => invalid[name]);
      document.getElementById(first ? `product-${first}` : "part-0")?.focus();
      return;
    }
    setBusy(true);
    try {
      onSaved(
        product
          ? await updateProduct(form, product.version)
          : await createProduct(form),
      );
    } catch (caught) {
      setErrors({ form: saveProblem(toApiProblem(caught)) });
      setBusy(false);
    }
  }

  return (
    <FormDialog
      title={
        product ? product.name : bundle ? "Tambah paket" : "Tambah produk"
      }
      error={errors.form}
      busy={busy}
      submit={product ? "Simpan perubahan" : "Tambahkan"}
      onSubmit={save}
      onClose={onClose}
    >
      {product ? (
        <p className="text-sm text-ink-700">
          SKU {product.sku}
          {product.components.length
            ? `, berisi ${product.components
                .map((part) => `${part.quantity}× ${part.name}`)
                .join(", ")}`
            : ""}
        </p>
      ) : (
        <Field
          id="product-sku"
          label="SKU"
          error={errors.sku}
          hint="Kode tetap yang dipakai stok dan pesanan. Tidak bisa diganti nanti."
        >
          {(props) => (
            <Input
              {...props}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={form.sku}
              onChange={(event) =>
                set({ sku: event.target.value.toLowerCase() })
              }
            />
          )}
        </Field>
      )}
      <Field id="product-name" label="Nama" error={errors.name}>
        {(props) => (
          <Input
            {...props}
            maxLength={160}
            autoComplete="off"
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="product-category" label="Kategori">
          {(props) => (
            <Select
              {...props}
              value={form.category}
              onChange={(event) => set({ category: event.target.value })}
            >
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="product-unit" label="Ukuran" error={errors.unit}>
          {(props) => (
            <Input
              {...props}
              maxLength={32}
              autoComplete="off"
              placeholder={bundle ? "1 paket" : "5 kg"}
              value={form.unit}
              onChange={(event) => set({ unit: event.target.value })}
            />
          )}
        </Field>
        <Field id="product-price" label="Harga (Rp)" error={errors.price}>
          {(props) => (
            <Input
              {...props}
              inputMode="numeric"
              autoComplete="off"
              value={form.price}
              onChange={(event) =>
                set({ price: event.target.value.replace(/\D/g, "") })
              }
            />
          )}
        </Field>
        {product ? (
          <Field id="product-status" label="Status">
            {(props) => (
              <Select
                {...props}
                value={form.status}
                onChange={(event) =>
                  set({ status: event.target.value as ProductForm["status"] })
                }
              >
                <option value="ACTIVE">Dijual</option>
                <option value="INACTIVE">Dihentikan</option>
              </Select>
            )}
          </Field>
        ) : null}
      </div>

      {bundle && !product ? (
        <fieldset aria-describedby="parts-hint">
          <legend className="text-sm font-semibold">Isi paket</legend>
          <ul className="mt-1.5 grid gap-2">
            {form.parts.map((part, index) => (
              <li key={index} className="flex gap-2">
                <Input
                  id={`part-${index}`}
                  aria-label={`SKU barang ${index + 1}`}
                  placeholder="SKU barang"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={part.sku}
                  onChange={(event) =>
                    setPart(index, { sku: event.target.value.toLowerCase() })
                  }
                />
                <Input
                  aria-label={`Jumlah barang ${index + 1}`}
                  inputMode="numeric"
                  className="w-20 shrink-0"
                  value={part.quantity}
                  onChange={(event) =>
                    setPart(index, {
                      quantity: event.target.value.replace(/\D/g, ""),
                    })
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 shrink-0"
                  aria-label={`Hapus barang ${index + 1}`}
                  disabled={form.parts.length === 1}
                  onClick={() =>
                    set({
                      parts: form.parts.filter(
                        (_, position) => position !== index,
                      ),
                    })
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="mt-2"
            disabled={form.parts.length >= 20}
            onClick={() => set({ parts: [...form.parts, NEW_PART] })}
          >
            <Plus aria-hidden="true" />
            Barang lain
          </Button>
          <div className="mt-1.5">
            <Hint id="parts-hint" error={errors.parts}>
              Stok paket mengikuti stok isinya. Isi paket tidak bisa diganti
              nanti.
            </Hint>
          </div>
        </fieldset>
      ) : null}

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Field
            id="product-image"
            label="Alamat foto"
            optional
            hint="Dari Open Food Facts, Open Beauty Facts, atau Wikimedia Commons."
          >
            {(props) => (
              <Input
                {...props}
                type="url"
                maxLength={512}
                autoComplete="off"
                value={form.imageUrl}
                onChange={(event) => set({ imageUrl: event.target.value })}
              />
            )}
          </Field>
        </div>
        {/* Only a saved photo: next/image refuses an address still being typed. */}
        {product?.imageUrl ? (
          <ProductPhoto
            product={{ imageUrl: product.imageUrl, imageFit: form.imageFit }}
            sizes="80px"
            className="mt-7 size-20 rounded-md border border-border"
          />
        ) : null}
      </div>
      {form.imageUrl ? (
        <Field id="product-fit" label="Tampilan foto">
          {(props) => (
            <Select
              {...props}
              value={form.imageFit}
              onChange={(event) =>
                set({
                  imageFit: event.target.value as ProductForm["imageFit"],
                })
              }
            >
              <option value="COVER">Penuhi bingkai</option>
              <option value="TOP">Penuhi bingkai, utamakan bagian atas</option>
              <option value="CONTAIN">Tampil utuh</option>
            </Select>
          )}
        </Field>
      ) : null}
    </FormDialog>
  );
}
