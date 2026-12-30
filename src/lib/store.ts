import { useMemo, useSyncExternalStore } from "react";
import { api, toApiProblem } from "@/lib/api";
import { clearCart } from "@/lib/cart";
import { MERCHANT_ID } from "@/lib/config";
import type { LocationResponse, PageResponse } from "@/types/api";

/** The store being shopped in, remembered on this device. */
export interface ChosenStore {
  id: string;
  name: string;
  city: string;
  merchantId: string;
}

const KEY = "finledger.store";
const listeners = new Set<() => void>();
const readRaw = () => window.localStorage.getItem(KEY);

function parse(raw: string | null): ChosenStore | null {
  if (!raw) return null;
  try {
    const store = JSON.parse(raw) as Partial<ChosenStore>;
    return store.id && store.merchantId ? (store as ChosenStore) : null;
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useStoredStore(): ChosenStore | null {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  return useMemo(() => parse(raw), [raw]);
}

function save(place: LocationResponse | null) {
  if (place?.merchantId) {
    const { id, name, city, merchantId } = place;
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ id, name, city, merchantId }),
    );
  } else {
    window.localStorage.removeItem(KEY);
  }
  listeners.forEach((listener) => listener());
}

/** Another store has other goods and stock, so the cart starts again. */
export function chooseStore(place: LocationResponse): void {
  if (parse(readRaw())?.id !== place.id) clearCart();
  save(place);
}

async function firstStore(q?: string): Promise<LocationResponse | undefined> {
  const { data } = await api.get<PageResponse<LocationResponse>>(
    "/locations/search",
    { params: { type: "STORE", q, size: 1 }, skipErrorToast: true },
  );
  return data.content[0];
}

async function fetchPlace(id: string): Promise<LocationResponse | null> {
  try {
    const { data } = await api.get<LocationResponse>(`/locations/${id}`, {
      skipErrorToast: true,
    });
    return data;
  } catch (caught) {
    if (toApiProblem(caught).status === 404) return null;
    throw caught;
  }
}

/**
 * Makes sure a store that is still open is chosen. Rejects when the backend
 * cannot be reached, or resolves to false when there is no store at all.
 */
export async function ensureStore(): Promise<boolean> {
  const stored = parse(readRaw());
  if (stored) {
    const place = await fetchPlace(stored.id);
    if (place?.status === "ACTIVE" && place.merchantId) {
      save(place);
      return true;
    }
    clearCart();
    save(null);
  }
  const place = (await firstStore(MERCHANT_ID)) ?? (await firstStore());
  if (place) save(place);
  return Boolean(place);
}
