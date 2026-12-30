import { api, withIdempotencyKey } from "@/lib/api";
import type {
  LocationResponse,
  UserRolesRequest,
  TemporaryPasswordResponse,
  UserCreateRequest,
  UserResponse,
} from "@/types/api";

export const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: "Pelanggan",
  STORE_STAFF: "Petugas toko",
  DC_STAFF: "Petugas gudang",
  PROCUREMENT: "Pengadaan pusat",
  FRANCHISE_OWNER: "Pemilik waralaba",
  ADMIN: "Admin",
};

export const ROLE_HINT: Record<string, string> = {
  CUSTOMER: "Belanja, dengan dompet berisi saldo dan poin demo",
  STORE_STAFF: "Bekerja di toko yang dipilih",
  DC_STAFF: "Bekerja di pusat distribusi yang dipilih",
  PROCUREMENT: "Mengurus barang untuk semua lokasi",
  FRANCHISE_OWNER: "Melihat data toko waralaba yang dipilih",
  ADMIN: "Mengembalikan uang, membayar toko, dan mengatur pengguna",
};

/** Whether the role can be given at this place; false for roles without one. */
export function rolePlace(role: string, place: LocationResponse): boolean {
  if (role === "STORE_STAFF") return place.type === "STORE";
  if (role === "FRANCHISE_OWNER") return place.ownership === "FRANCHISE";
  return role === "DC_STAFF" && place.type === "DC";
}

/** The same rules as the backend. */
export function validateRoles({
  roles,
  locations,
}: UserRolesRequest): string | undefined {
  if (!roles.length) return "Pilih minimal satu peran.";
  const missing = roles.find(
    (role) =>
      ["STORE_STAFF", "DC_STAFF", "FRANCHISE_OWNER"].includes(role) &&
      !locations?.[role]?.length,
  );
  return missing && `Pilih lokasi untuk ${ROLE_LABEL[missing]}.`;
}

/** What the user has now, in the shape the form and the backend use. */
export function rolesOf(user: UserResponse): UserRolesRequest {
  return {
    // MERCHANT became FRANCHISE_OWNER and cannot be given any more.
    roles: user.roles.filter((role) => role in ROLE_LABEL),
    locations: Object.fromEntries(
      Object.entries(user.locations ?? {}).map(([role, places]) => [
        role,
        places.map((place) => place.id),
      ]),
    ),
  };
}

export const placeNames = (user: UserResponse) =>
  [
    ...new Set(
      Object.values(user.locations ?? {})
        .flat()
        .map((place) => place.name),
    ),
  ].join(", ");

export const roleNames = (roles: string[]) =>
  roles
    .filter((role) => role !== "MERCHANT" || roles.length === 1)
    .map((role) => ROLE_LABEL[role] ?? "Toko")
    .join(", ");

/** The same limits as the backend. */
export function validateUser(username: string, password: string) {
  const errors: { username?: string; password?: string } = {};
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    errors.username =
      "Pakai 3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau strip.";
  }
  errors.password = validatePassword(password);
  return errors;
}

export function validatePassword(password: string) {
  return password.length < 8 || password.length > 72
    ? "Pakai 8 sampai 72 karakter."
    : undefined;
}

export async function fetchUser(id: string): Promise<UserResponse> {
  const { data } = await api.get<UserResponse>(`/users/${id}`, {
    skipErrorToast: true,
  });
  return data;
}

export async function createUser(
  body: UserCreateRequest,
  key: string,
): Promise<UserResponse> {
  const { data } = await api.post<UserResponse>("/users", body, {
    ...withIdempotencyKey(key),
    skipErrorToast: true,
  });
  return data;
}

/** Every call makes a new temporary password and ends the user's sessions. */
export async function resetPassword(id: string): Promise<string> {
  const { data } = await api.post<TemporaryPasswordResponse>(
    `/users/${id}/password-reset`,
    undefined,
    { skipErrorToast: true },
  );
  return data.temporaryPassword;
}

export async function fetchLocations(): Promise<LocationResponse[]> {
  const { data } = await api.get<LocationResponse[]>("/locations", {
    skipErrorToast: true,
  });
  return data;
}

/** Replaces every role. The user stays signed in, with the new roles. */
export async function updateRoles(
  id: string,
  body: UserRolesRequest,
): Promise<UserResponse> {
  const { data } = await api.put<UserResponse>(`/users/${id}/roles`, body, {
    skipErrorToast: true,
  });
  return data;
}

export async function setUserEnabled(
  id: string,
  enabled: boolean,
): Promise<UserResponse> {
  const { data } = await api.patch<UserResponse>(
    `/users/${id}/status`,
    { enabled },
    { skipErrorToast: true },
  );
  return data;
}
