import { api, withIdempotencyKey } from "@/lib/api";
import { parseBackendDate, toBackendDate } from "@/lib/format";
import type {
  PageResponse,
  SettlementPreviewResponse,
  SettlementResponse,
} from "@/types/api";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export interface Period {
  start: Date;
  end: Date;
}

/**
 * From the end of the last batch until a minute ago. Batches never overlap and
 * never reach past the last minute, so no payment is skipped or paid twice.
 */
export function nextPeriod(
  batches: SettlementResponse[],
  now = new Date(),
): Period {
  const end = new Date(Math.floor(now.getTime() / MINUTE - 1) * MINUTE);
  const ends = batches
    .filter((batch) => batch.status !== "CANCELLED")
    .map((batch) => parseBackendDate(batch.periodEnd).getTime());
  return {
    start: new Date(ends.length ? Math.max(...ends) : end.getTime() - 30 * DAY),
    end,
  };
}

/**
 * Value for a `datetime-local` input, in the visitor's own time zone. Seconds
 * stay when there are any, or the next batch would overlap the last one.
 */
export function toInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * MINUTE);
  return local.toISOString().slice(0, date.getSeconds() ? 19 : 16);
}

export async function fetchBatches(
  merchantId?: string,
): Promise<SettlementResponse[]> {
  const { data } = await api.get<PageResponse<SettlementResponse>>(
    "/settlements",
    { params: { merchantId, size: 50 }, skipErrorToast: true },
  );
  return data.content;
}

export async function fetchBatch(id: string): Promise<SettlementResponse> {
  const { data } = await api.get<SettlementResponse>(`/settlements/${id}`, {
    skipErrorToast: true,
  });
  return data;
}

export async function previewBatch(
  merchantId: string,
  period: Period,
): Promise<SettlementPreviewResponse> {
  const { data } = await api.get<SettlementPreviewResponse>(
    "/settlements/preview",
    {
      params: {
        merchantId,
        currency: "IDR",
        from: toBackendDate(period.start),
        to: toBackendDate(period.end),
      },
      skipErrorToast: true,
    },
  );
  return data;
}

/** Creates exactly what was previewed. */
export async function createBatch(
  preview: SettlementPreviewResponse,
  key: string,
): Promise<SettlementResponse> {
  const { merchantId, currency, periodStart, periodEnd, feePercent } = preview;
  const { data } = await api.post<SettlementResponse>(
    "/settlements",
    { merchantId, currency, periodStart, periodEnd, feePercent },
    { ...withIdempotencyKey(key), skipErrorToast: true },
  );
  return data;
}

export async function payBatch(
  id: string,
  key: string,
): Promise<SettlementResponse> {
  const { data } = await api.post<SettlementResponse>(
    `/settlements/${id}/pay`,
    undefined,
    { ...withIdempotencyKey(key), skipErrorToast: true },
  );
  return data;
}

export async function cancelBatch(id: string): Promise<SettlementResponse> {
  const { data } = await api.post<SettlementResponse>(
    `/settlements/${id}/cancel`,
    {},
    { skipErrorToast: true },
  );
  return data;
}
