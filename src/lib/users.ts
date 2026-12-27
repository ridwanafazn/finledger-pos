import { api, withIdempotencyKey } from "@/lib/api";
import type { UserCreateRequest, UserResponse } from "@/types/api";

export const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: "Pelanggan",
  MERCHANT: "Toko",
  ADMIN: "Admin",
};

export const roleNames = (roles: string[]) =>
  roles.map((role) => ROLE_LABEL[role] ?? role).join(", ");

/** The same limits as the backend. */
export function validateUser(username: string, password: string) {
  const errors: { username?: string; password?: string } = {};
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    errors.username =
      "Pakai 3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau strip.";
  }
  if (password.length < 8 || password.length > 72) {
    errors.password = "Pakai 8 sampai 72 karakter.";
  }
  return errors;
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
