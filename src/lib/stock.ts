import { api } from "@/lib/api";
import type { LocationResponse, UserResponse } from "@/types/api";

/** Roles that can look at stock, next to admins. */
export const STOCK_ROLES = [
  "STORE_STAFF",
  "DC_STAFF",
  "FRANCHISE_OWNER",
  "PROCUREMENT",
];

export const MOVEMENT_LABEL: Record<string, string> = {
  INITIAL: "Stok awal",
  SALE: "Terjual",
  RETURN: "Dikembalikan pembeli",
  RECEIPT: "Barang masuk",
  TRANSFER_OUT: "Dikirim ke lokasi lain",
  TRANSFER_IN: "Diterima dari lokasi lain",
  ADJUSTMENT: "Penyesuaian",
  RECALL: "Ditarik dari penjualan",
  EXPIRED: "Kedaluwarsa",
};

/** The places a user works at, each once. With roles, only those roles count. */
export function placesOf(user: UserResponse, roles?: string[]): LocationResponse[] {
  const places = Object.entries(user.locations ?? {})
    .filter(([role]) => !roles || roles.includes(role))
    .flatMap(([, list]) => list);
  return [...new Map(places.map((place) => [place.id, place])).values()];
}

/** Can be sent again safely: the same amount counts once, another is refused. */
export async function openStock(
  locationId: string,
  sku: string,
  quantity: number,
): Promise<void> {
  await api.post(
    "/stock/opening",
    { locationId, items: [{ sku, quantity }] },
    { skipErrorToast: true },
  );
}
