import { api, withIdempotencyKey } from "@/lib/api";
import type {
  CouponResponse,
  OrderResponse,
  OrderStatus,
  RefundResponse,
} from "@/types/api";

const QUIET = { skipErrorToast: true };

export const ORDER_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Menunggu pembayaran",
  PAID: "Sudah dibayar",
  PREPARING: "Sedang disiapkan",
  READY: "Siap",
  OUT_FOR_DELIVERY: "Sedang diantar",
  COMPLETED: "Selesai",
  EXPIRED: "Lewat batas waktu",
  CANCELLED: "Dibatalkan",
  REFUNDED: "Uang dikembalikan",
};

/** The payment was sent and the ledger has not answered yet. */
export function isPaying(order: Pick<OrderResponse, "status" | "processing">) {
  return order.status === "PENDING_PAYMENT" && order.processing === true;
}

export function orderLabel(
  order: Pick<OrderResponse, "status" | "fulfillment" | "processing">,
) {
  if (isPaying(order)) return "Pembayaran sedang diproses";
  if (order.status !== "READY") return ORDER_LABEL[order.status];
  return order.fulfillment === "DELIVERY" ? "Siap diantar" : "Siap diambil";
}

/** What the store does next, as a button. */
export function nextStepLabel(order: OrderResponse): string | null {
  switch (order.nextStatus) {
    case "PREPARING":
      return "Mulai siapkan";
    case "READY":
      return "Tandai siap";
    case "OUT_FOR_DELIVERY":
      return "Serahkan ke kurir";
    case "COMPLETED":
      return order.fulfillment === "DELIVERY"
        ? "Sudah diterima pembeli"
        : "Serahkan ke pembeli";
    default:
      return null;
  }
}

/** The order may still change without the buyer doing anything. */
export function isMoving(order: OrderResponse): boolean {
  return ["PENDING_PAYMENT", "PAID", "PREPARING", "READY", "OUT_FOR_DELIVERY"].includes(
    order.status,
  );
}

/** Units that can still be sent back, per SKU. Empty while nothing can be. */
export function returnable(order: OrderResponse) {
  const open = order.refunds.some((refund) => refund.status === "REQUESTED");
  const allowed = ["PAID", "PREPARING", "READY", "COMPLETED"].includes(order.status);
  if (open || !allowed) return [];
  return order.items
    .map((item) => ({ ...item, left: item.quantity - item.refundedQuantity }))
    .filter((item) => item.left > 0);
}

export async function fetchOrder(id: string): Promise<OrderResponse> {
  return (await api.get<OrderResponse>(`/orders/${id}`, QUIET)).data;
}

export async function payOrder(
  id: string,
  tender: { idr: number; points: number },
): Promise<OrderResponse> {
  return (await api.post<OrderResponse>(`/orders/${id}/pay`, tender, QUIET)).data;
}

export async function cancelOrder(id: string): Promise<OrderResponse> {
  return (await api.post<OrderResponse>(`/orders/${id}/cancel`, {}, QUIET)).data;
}

export async function advanceOrder(order: OrderResponse): Promise<OrderResponse> {
  const { data } = await api.post<OrderResponse>(
    `/store-orders/${order.id}/status`,
    { status: order.nextStatus },
    QUIET,
  );
  return data;
}

export async function requestRefund(
  orderId: string,
  body: { reason: string; items: Array<{ sku: string; quantity: number }> },
  key: string,
): Promise<RefundResponse> {
  const { data } = await api.post<RefundResponse>(
    `/orders/${orderId}/refunds`,
    body,
    { ...withIdempotencyKey(key), ...QUIET },
  );
  return data;
}

/** Can be sent again safely: a decision is only carried out once. */
export async function decideRefund(
  id: string,
  decision: "approve" | "reject",
  body: { note?: string; restock?: string[] },
): Promise<RefundResponse> {
  return (await api.post<RefundResponse>(`/refunds/${id}/${decision}`, body, QUIET)).data;
}

export async function fetchCoupons(): Promise<CouponResponse[]> {
  return (await api.get<CouponResponse[]>("/vouchers/mine", QUIET)).data;
}
