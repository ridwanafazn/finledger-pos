import { api, withIdempotencyKey } from "@/lib/api";
import type { ReversalResponse, TransactionDetailResponse } from "@/types/api";

export async function refundPayment(
  id: string,
  reason: string,
  key: string,
): Promise<ReversalResponse> {
  const { data } = await api.post<ReversalResponse>(
    `/ledger/transactions/${id}/reverse`,
    { reason },
    { ...withIdempotencyKey(key), skipErrorToast: true },
  );
  return data;
}

/** Id of the refund journal, or null while the payment still stands. */
export async function fetchRefundId(id: string): Promise<string | null> {
  const { data } = await api.get<TransactionDetailResponse>(
    `/ledger/transactions/${id}`,
    { skipErrorToast: true },
  );
  return data.reversedById ?? null;
}
