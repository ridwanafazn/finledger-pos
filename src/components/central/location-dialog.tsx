"use client";

import { useState } from "react";
import { Field, FormDialog, saveProblem } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { toApiProblem } from "@/lib/api";
import {
  createLocation,
  TYPE_LABEL,
  updateLocation,
  validateLocation,
  type LocationErrors,
  type LocationForm,
} from "@/lib/locations";
import type { LocationResponse, LocationType } from "@/types/api";

const EMPTY: LocationForm = {
  code: "",
  type: "STORE",
  name: "",
  city: "",
  address: "",
  ownership: "OWNED",
  status: "ACTIVE",
};
const ORDER = ["code", "name", "city"] as const;

export function LocationDialog({
  place,
  onSaved,
  onClose,
}: {
  place?: LocationResponse;
  onSaved: (place: LocationResponse) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<LocationForm>(
    place ? { ...place, address: place.address ?? "" } : EMPTY,
  );
  const [errors, setErrors] = useState<LocationErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (next: Partial<LocationForm>) =>
    setForm((current) => ({ ...current, ...next }));

  async function save() {
    const invalid = validateLocation(form);
    setErrors(invalid);
    const first = ORDER.find((name) => invalid[name]);
    if (first) {
      document.getElementById(`location-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      onSaved(
        place ? await updateLocation(place, form) : await createLocation(form),
      );
    } catch (caught) {
      setErrors({ form: saveProblem(toApiProblem(caught)) });
      setBusy(false);
    }
  }

  return (
    <FormDialog
      title={place ? place.name : "Tambah lokasi"}
      error={errors.form}
      busy={busy}
      submit={place ? "Simpan perubahan" : "Tambahkan"}
      onSubmit={save}
      onClose={onClose}
    >
      {place ? (
        <p className="text-sm text-ink-700">
          {TYPE_LABEL[place.type]}, kode {place.code}
          {place.type === "STORE"
            ? place.ownership === "FRANCHISE"
              ? ", waralaba"
              : ", milik sendiri"
            : ""}
          {place.merchantId
            ? `. Pembayaran masuk ke akun ${place.merchantId}.`
            : ""}
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="location-type" label="Jenis">
              {(props) => (
                <Select
                  {...props}
                  value={form.type}
                  onChange={(event) =>
                    set({ type: event.target.value as LocationType })
                  }
                >
                  {Object.entries(TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {form.type === "STORE" ? (
              <Field id="location-ownership" label="Kepemilikan">
                {(props) => (
                  <Select
                    {...props}
                    value={form.ownership}
                    onChange={(event) =>
                      set({
                        ownership: event.target
                          .value as LocationForm["ownership"],
                      })
                    }
                  >
                    <option value="OWNED">Milik sendiri</option>
                    <option value="FRANCHISE">Waralaba</option>
                  </Select>
                )}
              </Field>
            ) : null}
          </div>
          <Field
            id="location-code"
            label="Kode"
            error={errors.code}
            hint="Contoh: toko-002. Kode, jenis, dan kepemilikan tidak bisa diganti nanti."
          >
            {(props) => (
              <Input
                {...props}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={form.code}
                onChange={(event) =>
                  set({ code: event.target.value.toLowerCase() })
                }
              />
            )}
          </Field>
        </>
      )}
      <Field id="location-name" label="Nama" error={errors.name}>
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
      <Field id="location-city" label="Kota" error={errors.city}>
        {(props) => (
          <Input
            {...props}
            maxLength={64}
            autoComplete="off"
            value={form.city}
            onChange={(event) => set({ city: event.target.value })}
          />
        )}
      </Field>
      <Field id="location-address" label="Alamat" optional>
        {(props) => (
          <Input
            {...props}
            maxLength={255}
            autoComplete="off"
            value={form.address}
            onChange={(event) => set({ address: event.target.value })}
          />
        )}
      </Field>
      {place ? (
        <Field
          id="location-status"
          label="Status"
          hint={
            place.type === "STORE"
              ? "Toko yang ditutup tidak menerima pembayaran dan hilang dari daftar pembeli."
              : undefined
          }
        >
          {(props) => (
            <Select
              {...props}
              value={form.status}
              onChange={(event) =>
                set({ status: event.target.value as LocationForm["status"] })
              }
            >
              <option value="ACTIVE">Buka</option>
              <option value="INACTIVE">Ditutup</option>
            </Select>
          )}
        </Field>
      ) : null}
    </FormDialog>
  );
}
