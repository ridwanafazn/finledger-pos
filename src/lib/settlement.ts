import { api, withIdempotencyKey } from "@/lib/api";
import { parseBackendDate, toBackendDate } from "@/lib/format";
import type {
  AccountResponse,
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
 * Every stretch no batch covers yet, oldest first, from the day the store's
 * account opened until a minute ago. A cancelled batch leaves its stretch open.
 */
export function openPeriods(
  batches: SettlementResponse[],
  openedAt?: string,
  now = new Date(),
): Period[] {
  const end = Math.floor(now.getTime() / MINUTE - 1) * MINUTE;
  let start = openedAt
    ? Math.floor(parseBackendDate(openedAt).getTime() / MINUTE) * MINUTE
    : end - 30 * DAY;
  const periods: Period[] = [];
  const add = (until: number) => {
    if (until > start)
      periods.push({ start: new Date(start), end: new Date(until) });
  };
  batches
    .filter((batch) => batch.status !== "CANCELLED")
    .map((batch) => ({
      start: parseBackendDate(batch.periodStart).getTime(),
      end: parseBackendDate(batch.periodEnd).getTime(),
    }))
    .sort((a, b) => a.start - b.start)
    .forEach((batch) => {
      add(Math.min(batch.start, end));
      start = Math.max(start, batch.end);
    });
  add(end);
  return periods;
}

/** The open stretches of one store, from all its batches. */
export async function fetchOpenPeriods(merchantId: string): Promise<Period[]> {
  const batches: SettlementResponse[] = [];
  const accounts = api.get<PageResponse<AccountResponse>>("/ledger/accounts", {
    params: { ownerId: merchantId, currency: "IDR", size: 1 },
    skipErrorToast: true,
  });
  for (let page = 0, total = 1; page < total; page += 1) {
    const { data } = await api.get<PageResponse<SettlementResponse>>(
      "/settlements",
      { params: { merchantId, page, size: 100 }, skipErrorToast: true },
    );
    batches.push(...data.content);
    total = data.page.totalPages;
  }
  return openPeriods(
    batches.filter((batch) => batch.currency === "IDR"),
    (await accounts).data.content[0]?.createdAt,
  );
}

/**
 * Value for a `datetime-local` input, in the visitor's own time zone. Seconds
 * stay when there are any, or the next batch would overlap the last one.
 */
export function toInputValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * MINUTE);
  return local.toISOString().slice(0, date.getSeconds() ? 19 : 16);
}

export async function fetchBatches(): Promise<SettlementResponse[]> {
  const { data } = await api.get<PageResponse<SettlementResponse>>(
    "/settlements",
    { params: { size: 50 }, skipErrorToast: true },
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
