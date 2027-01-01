import { api } from "@/lib/api";
import type { LocationResponse, LocationType } from "@/types/api";

export const TYPE_LABEL: Record<LocationType, string> = {
  STORE: "Toko",
  DC: "Pusat distribusi",
};

export interface LocationForm {
  code: string;
  type: LocationType;
  name: string;
  city: string;
  address: string;
  ownership: LocationResponse["ownership"];
  status: LocationResponse["status"];
}

export type LocationErrors = Partial<
  Record<"code" | "name" | "city" | "form", string>
>;

/** The same limits as the backend, which checks them again. */
export function validateLocation(form: LocationForm) {
  const errors: LocationErrors = {};
  if (!/^[a-z0-9-]{3,32}$/.test(form.code.trim())) {
    errors.code = "Pakai 3 sampai 32 karakter: huruf kecil, angka, atau strip.";
  }
  if (!form.name.trim()) errors.name = "Isi nama lokasi.";
  if (!form.city.trim()) errors.city = "Isi kotanya.";
  return errors;
}

export async function createLocation(
  form: LocationForm,
): Promise<LocationResponse> {
  const { data } = await api.post<LocationResponse>(
    "/locations",
    {
      code: form.code.trim(),
      type: form.type,
      name: form.name.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      ownership: form.type === "STORE" ? form.ownership : "OWNED",
    },
    { skipErrorToast: true },
  );
  return data;
}

export async function updateLocation(
  place: LocationResponse,
  form: LocationForm,
): Promise<LocationResponse> {
  const { data } = await api.patch<LocationResponse>(
    `/locations/${place.id}`,
    {
      version: place.version,
      name: form.name.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      status: form.status,
    },
    { skipErrorToast: true },
  );
  return data;
}
