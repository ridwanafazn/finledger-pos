import { api, withIdempotencyKey } from "@/lib/api";
import type {
  CountStatus,
  PageResponse,
  PurchaseOrderStatus,
  TransferStatus,
} from "@/types/api";

export const PO_LABEL: Record<PurchaseOrderStatus, string> = {
  DRAFT: "Draf",
  ORDERED: "Sudah dipesan",
  PARTIALLY_RECEIVED: "Datang sebagian",
  RECEIVED: "Diterima lengkap",
  CLOSED: "Ditutup",
  CANCELLED: "Dibatalkan",
};

export const TRANSFER_LABEL: Record<TransferStatus, string> = {
  REQUESTED: "Menunggu dikirim",
  IN_TRANSIT: "Di jalan",
  RECEIVED: "Sudah diterima",
  CANCELLED: "Dibatalkan",
};

export const COUNT_LABEL: Record<CountStatus, string> = {
  COUNTING: "Sedang dihitung",
  SUBMITTED: "Menunggu persetujuan",
  APPROVED: "Selesai",
  REJECTED: "Ditolak",
  CANCELLED: "Dibatalkan",
};

const QUIET = { skipErrorToast: true };

/** A change. With a key, sending it again never does it twice. */
export async function send<T>(
  url: string,
  body: unknown = {},
  { key, method = "post" }: { key?: string; method?: "post" | "put" } = {},
): Promise<T> {
  const { data } = await api[method]<T>(url, body, {
    ...(key ? withIdempotencyKey(key) : {}),
    ...QUIET,
  });
  return data;
}

export async function removeRule(locationId: string, sku: string) {
  await api.delete("/replenishment/rules", {
    params: { locationId, sku },
    ...QUIET,
  });
}

export interface Line {
  sku: string;
  quantity: string;
  cost: string;
}

export const EMPTY_LINE: Line = { sku: "", quantity: "", cost: "" };

/** The same rules as the backend: every product once, with a quantity. */
export function lineProblem(lines: Line[]): string | undefined {
  if (lines.some(({ sku, quantity }) => !sku.trim() || !(Number(quantity) > 0))) {
    return "Isi SKU dan jumlah lebih dari 0 di setiap baris.";
  }
  if (new Set(lines.map(({ sku }) => sku.trim())).size < lines.length) {
    return "Satu barang cukup satu baris.";
  }
}

export const digits = (text: string) => text.replace(/\D/g, "");

/** A short list that is not paged, in the shape the paged lists expect. */
export function onePage<T>(content: T[] | null): PageResponse<T> | null {
  return (
    content && {
      content,
      page: {
        number: 0,
        size: content.length,
        totalElements: content.length,
        totalPages: 1,
        first: true,
        last: true,
        numberOfElements: content.length,
      },
      sort: [],
      filters: {},
    }
  );
}
