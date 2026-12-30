"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { toApiProblem } from "@/lib/api";
import { toBackendDate } from "@/lib/format";
import { toInputValue } from "@/lib/settlement";
import {
  createVoucher,
  findNewVoucher,
  validateVoucher,
  type VoucherErrors,
  type VoucherForm,
} from "@/lib/vouchers";
import type { VoucherResponse } from "@/types/api";

const MINUTE = 60_000;

/** From this minute until thirty days later. */
function emptyForm(): VoucherForm {
  const now = Math.floor(Date.now() / MINUTE) * MINUTE;
  return {
    code: "",
    name: "",
    description: "",
    points: "",
    discount: "",
    minSpend: "",
    quota: "",
    from: toInputValue(new Date(now)),
    to: toInputValue(new Date(now + 30 * 24 * 60 * MINUTE)),
  };
}

const HINTS: Partial<Record<keyof VoucherForm, string>> = {
  name: "Misalnya Kopi susu dingin atau Potongan Rp10.000.",
  code: "Untuk hadiah barang, ditunjukkan di kasir. Misalnya KOPI-SUSU.",
  description: "Tampil ke pelanggan di bawah nama voucher.",
  discount: "Memotong total belanja. Kosongkan untuk hadiah barang.",
  minSpend: "Belanja paling sedikit supaya potongan berlaku.",
  quota: "Satu akun hanya bisa menukar sekali.",
};

const ORDER = ["name", "code", "points", "quota", "discount", "minSpend", "from", "to"] as const;

export function NewVoucherDialog({
  onCreated,
  onClose,
}: {
  onCreated: (voucher: VoucherResponse) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState(emptyForm);
  const [errors, setErrors] = useState<VoucherErrors & { form?: string }>({});
  const [busy, setBusy] = useState(false);

  const field = (name: keyof VoucherForm) => ({
    id: `voucher-${name}`,
    value: values[name],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setValues((current) => ({
        ...current,
        [name]: name === "code" ? value.toUpperCase() : value,
      }));
    },
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby":
      errors[name] || HINTS[name] ? `voucher-${name}-hint` : undefined,
  });
  const hint = (name: keyof VoucherForm) =>
    errors[name] || HINTS[name] ? (
      <Hint id={`voucher-${name}-hint`} error={errors[name]}>
        {HINTS[name]}
      </Hint>
    ) : null;

  function fail(next: typeof errors) {
    setErrors(next);
    const invalid = ORDER.find((name) => next[name]);
    if (invalid) document.getElementById(`voucher-${invalid}`)?.focus();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const invalid = validateVoucher(values);
    if (Object.keys(invalid).length) return fail(invalid);

    const code = values.code.trim();
    setBusy(true);
    setErrors({});
    try {
      onCreated(
        await createVoucher({
          code,
          name: values.name.trim(),
          description: values.description.trim() || undefined,
          pointsCost: Number(values.points),
          totalQuota: Number(values.quota),
          discountAmount: Number(values.discount) || undefined,
          minSpend: Number(values.minSpend) || undefined,
          startsAt: toBackendDate(new Date(values.from)),
          endsAt: toBackendDate(new Date(values.to)),
        }),
      );
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      const refused = status >= 400 && status < 500;
      if (!refused) {
        // The answer may be lost while the voucher was made.
        const made = await findNewVoucher(code).catch(() => undefined);
        if (made) return onCreated(made);
      }
      setBusy(false);
      // 409: someone else took the code at the same moment.
      if (status === 409 || detail?.includes("sudah ada")) {
        return fail({ code: "Kode ini sudah dipakai voucher lain." });
      }
      fail({
        form: refused
          ? (detail ?? title)
          : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; kode yang sama tidak akan dibuat dua kali.",
      });
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open || busy ? undefined : onClose())}
    >
      <DialogContent>
        <form
          noValidate
          aria-busy={busy}
          className="flex min-h-0 flex-col"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div className="grid gap-4 overflow-y-auto px-5 pb-6 pt-5 sm:grid-cols-2 sm:px-6">
            <DialogTitle className="pr-10 text-2xl font-bold tracking-tight sm:col-span-2">
              Tambah voucher
            </DialogTitle>
            {errors.form ? (
              <Notice tone="danger" className="sm:col-span-2">
                {errors.form}
              </Notice>
            ) : null}
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="voucher-name">Nama</Label>
              <Input required maxLength={128} autoComplete="off" {...field("name")} />
              {hint("name")}
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="voucher-code">Kode</Label>
              <Input
                required
                maxLength={64}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                {...field("code")}
              />
              {hint("code")}
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="voucher-description">
                Keterangan{" "}
                <span className="font-normal text-ink-500">(boleh kosong)</span>
              </Label>
              <Input maxLength={1000} autoComplete="off" {...field("description")} />
              {hint("description")}
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="voucher-points">Harga dalam poin</Label>
              <Input required inputMode="numeric" autoComplete="off" {...field("points")} />
              {hint("points")}
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="voucher-quota">Kuota</Label>
              <Input required inputMode="numeric" autoComplete="off" {...field("quota")} />
              {hint("quota")}
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="voucher-discount">
                Potongan rupiah{" "}
                <span className="font-normal text-ink-500">(boleh kosong)</span>
              </Label>
              <Input inputMode="numeric" autoComplete="off" {...field("discount")} />
              {hint("discount")}
            </div>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="voucher-minSpend">Belanja minimal</Label>
              <Input inputMode="numeric" autoComplete="off" {...field("minSpend")} />
              {hint("minSpend")}
            </div>
            <div className="grid min-w-0 content-start gap-1.5">
              <Label htmlFor="voucher-from">Mulai</Label>
              <Input required type="datetime-local" {...field("from")} />
              {hint("from")}
            </div>
            <div className="grid min-w-0 content-start gap-1.5">
              <Label htmlFor="voucher-to">Berakhir</Label>
              <Input required type="datetime-local" {...field("to")} />
              {hint("to")}
            </div>
          </div>
          <div className="border-t border-border px-5 py-4 sm:px-6">
            <Button type="submit" size="lg" className="w-full" aria-busy={busy}>
              {busy ? "Menyimpan voucher" : "Simpan sebagai draf"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
