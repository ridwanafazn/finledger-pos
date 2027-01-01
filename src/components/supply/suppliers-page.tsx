"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useGet } from "@/hooks/use-page";
import { digits, onePage, send } from "@/lib/supply";
import type { SupplierResponse } from "@/types/api";
import { RowButton } from "./parts";

export function SuppliersPage() {
  return (
    <AdminPage
      title="Supplier"
      intro="Pemasok barang untuk pusat distribusi. Pesanan ke mereka dibuat di halaman Pembelian."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <Suppliers />
    </AdminPage>
  );
}

function Suppliers() {
  const { data, error, reload } = useGet<SupplierResponse[]>("/suppliers");
  const [open, setOpen] = useState<SupplierResponse | "new" | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function show(next: SupplierResponse | "new") {
    setSaved(null);
    setOpen(next);
  }

  return (
    <>
      <Button className="mt-5" aria-haspopup="dialog" onClick={() => show("new")}>
        <Plus aria-hidden="true" />
        Tambah supplier
      </Button>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved} sudah disimpan.
        </Notice>
      ) : null}
      <PagedList
        name="supplier"
        data={onePage(data)}
        error={error}
        empty="Belum ada supplier. Tambahkan satu untuk mulai membuat pesanan pembelian."
        onRetry={reload}
        onPage={() => undefined}
      >
        {(supplier) => (
          <RowButton
            title={supplier.name}
            detail={[supplier.code, supplier.contact].filter(Boolean).join(", ")}
            value={supplier.status === "ACTIVE" ? "Aktif" : "Berhenti"}
            note={`Tiba ${supplier.leadTimeDays} hari`}
            onClick={() => show(supplier)}
          />
        )}
      </PagedList>
      {open ? (
        <SupplierDialog
          supplier={open === "new" ? undefined : open}
          onSaved={(supplier) => {
            setOpen(null);
            setSaved(supplier.name);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function SupplierDialog({
  supplier,
  onSaved,
  onClose,
}: {
  supplier?: SupplierResponse;
  onSaved: (supplier: SupplierResponse) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    code: supplier?.code ?? "",
    name: supplier?.name ?? "",
    contact: supplier?.contact ?? "",
    days: String(supplier?.leadTimeDays ?? ""),
    status: supplier?.status ?? "ACTIVE",
  });
  const [errors, setErrors] = useState<{ code?: string; name?: string; days?: string }>({});
  const { busy, error, run } = useAction();
  const set = (change: Partial<typeof form>) =>
    setForm((current) => ({ ...current, ...change }));

  async function save() {
    const invalid = {
      code: /^[a-z0-9-]{3,32}$/.test(form.code)
        ? undefined
        : "Pakai 3 sampai 32 karakter: huruf kecil, angka, atau strip.",
      name: form.name.trim() ? undefined : "Isi nama supplier.",
      days:
        form.days && Number(form.days) <= 365 ? undefined : "Isi 0 sampai 365 hari.",
    };
    setErrors(invalid);
    const first = (["code", "name", "days"] as const).find((name) => invalid[name]);
    if (first) {
      document.getElementById(`supplier-${first}`)?.focus();
      return;
    }
    const body = {
      name: form.name.trim(),
      contact: form.contact.trim(),
      leadTimeDays: Number(form.days),
    };
    await run(async () =>
      onSaved(
        supplier
          ? await send<SupplierResponse>(
              `/suppliers/${supplier.id}`,
              { ...body, status: form.status, version: supplier.version },
              { method: "put" },
            )
          : await send<SupplierResponse>("/suppliers", { ...body, code: form.code }),
      ),
    );
  }

  return (
    <FormDialog
      title={supplier ? supplier.name : "Tambah supplier"}
      error={error}
      busy={busy}
      submit={supplier ? "Simpan perubahan" : "Tambahkan"}
      onSubmit={save}
      onClose={onClose}
    >
      {supplier ? null : (
        <Field
          id="supplier-code"
          label="Kode"
          error={errors.code}
          hint="Contoh: indofood. Tidak bisa diganti nanti."
        >
          {(props) => (
            <Input
              {...props}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={form.code}
              onChange={(event) => set({ code: event.target.value.toLowerCase() })}
            />
          )}
        </Field>
      )}
      <Field id="supplier-name" label="Nama" error={errors.name}>
        {(props) => (
          <Input
            {...props}
            maxLength={128}
            autoComplete="off"
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        )}
      </Field>
      <Field id="supplier-contact" label="Kontak" optional>
        {(props) => (
          <Input
            {...props}
            maxLength={128}
            autoComplete="off"
            value={form.contact}
            onChange={(event) => set({ contact: event.target.value })}
          />
        )}
      </Field>
      <Field
        id="supplier-days"
        label="Lama pengiriman (hari)"
        error={errors.days}
        hint="Dari pesanan sampai barang tiba di gudang."
      >
        {(props) => (
          <Input
            {...props}
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={form.days}
            onChange={(event) => set({ days: digits(event.target.value) })}
          />
        )}
      </Field>
      {supplier ? (
        <Field
          id="supplier-status"
          label="Status"
          hint="Supplier yang berhenti tidak bisa dipilih untuk pesanan baru."
        >
          {(props) => (
            <Select
              {...props}
              value={form.status}
              onChange={(event) =>
                set({ status: event.target.value as SupplierResponse["status"] })
              }
            >
              <option value="ACTIVE">Aktif</option>
              <option value="INACTIVE">Berhenti</option>
            </Select>
          )}
        </Field>
      ) : null}
    </FormDialog>
  );
}
