"use client";

import type { AxiosRequestConfig } from "axios";
import { api, toApiProblem } from "@/lib/api";
import { getWalletOwnerId, isReadOnlySession } from "@/lib/auth";
import { MERCHANT_ID } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import { newIdempotencyKey } from "@/lib/idempotency";
import type {
  AccountResponse,
  AuthLoginResponse,
  CheckoutRequest,
  CheckoutResponse,
  Currency,
  IdempotencyInspectionResponse,
  OutboxSummaryResponse,
  PageResponse,
  ReconciliationRunResponse,
  StockReconciliationResponse,
  SystemMetrics,
  VoucherRaceResponse,
} from "@/types/api";

export interface BurstResult {
  index: number;
  ok: boolean;
  status: number;
  durationMs: number;
  transactionId?: string;
  errorCode?: string;
  detail?: string;
}

export interface IdempotencyBurst {
  key: string;
  before: number;
  after: number;
  results: BurstResult[];
  replay: BurstResult;
}

/**
 * Who pays in the idempotency test. The read-only demo admin cannot pay, so the
 * public demo customer does, with a token of its own that never becomes the
 * session.
 */
async function payer(): Promise<{
  ownerId: string;
  config: AxiosRequestConfig;
}> {
  if (!isReadOnlySession()) {
    return { ownerId: getWalletOwnerId(), config: { skipErrorToast: true } };
  }
  const demo = DEMO_ACCOUNTS.find((account) => account.role === "CUSTOMER")!;
  const quiet = { skipErrorToast: true, skipAuthRedirect: true };
  const { data } = await api.post<AuthLoginResponse>(
    "/auth/login",
    { username: demo.username, password: demo.password },
    quiet,
  );
  return {
    ownerId: data.username,
    config: {
      ...quiet,
      headers: { Authorization: `Bearer ${data.accessToken}` },
    },
  };
}

async function fetchBalance(
  { ownerId, config }: Awaited<ReturnType<typeof payer>>,
  currency: Currency,
): Promise<number> {
  const { data } = await api.get<PageResponse<AccountResponse>>(
    "/ledger/accounts",
    {
      ...config,
      params: { ownerId, currency, size: 1 },
    },
  );
  return data.content[0]?.balance ?? 0;
}

/**
 * Sends five identical checkouts with one shared idempotency key.
 * The backend must create exactly one transaction and debit the balance once.
 */
export async function runIdempotencyBurst(
  amount = 1_000,
): Promise<IdempotencyBurst> {
  const key = newIdempotencyKey();
  const wallet = await payer();
  const send = {
    ...wallet.config,
    headers: { ...wallet.config.headers, "X-Idempotency-Key": key },
  };
  const before = await fetchBalance(wallet, "IDR");

  const payload: CheckoutRequest = {
    ownerId: wallet.ownerId,
    merchantId: MERCHANT_ID,
    totalAmount: amount,
    currency: "IDR",
    idempotencyKey: key,
    tenders: [
      {
        currency: "IDR",
        amount,
        description: "Proof idempotency",
      },
    ],
  };

  const results = await Promise.all(
    Array.from({ length: 5 }, (_, index) => {
      const started = performance.now();
      return api
        .post<CheckoutResponse>("/ledger/checkout", payload, send)
        .then((response) => ({
          index,
          ok: true,
          status: 200,
          durationMs: performance.now() - started,
          transactionId: response.data.transactionId,
        }))
        .catch((caught: unknown) => {
          const problem = toApiProblem(caught);
          return {
            index,
            ok: false,
            status: problem.status,
            durationMs: performance.now() - started,
            errorCode: problem.errorCode,
            detail: problem.detail ?? problem.title,
          };
        });
    }),
  );

  // A sequential replay after the burst should be served from the Redis cache.
  const replayStarted = performance.now();
  let replay: BurstResult;
  try {
    const { data } = await api.post<CheckoutResponse>(
      "/ledger/checkout",
      payload,
      send,
    );
    replay = {
      index: -1,
      ok: true,
      status: 200,
      durationMs: performance.now() - replayStarted,
      transactionId: data.transactionId,
    };
  } catch (caught) {
    const problem = toApiProblem(caught);
    replay = {
      index: -1,
      ok: false,
      status: problem.status,
      durationMs: performance.now() - replayStarted,
      errorCode: problem.errorCode,
      detail: problem.detail ?? problem.title,
    };
  }

  const after = await fetchBalance(wallet, "IDR");
  return { key, before, after, results, replay };
}

/** Twenty wallets race for a new voucher with a quota of five, on the backend. */
export async function runConcurrencyBurst(): Promise<VoucherRaceResponse> {
  const { data } = await api.post<VoucherRaceResponse>(
    "/admin/proofs/voucher-race",
    undefined,
    { skipErrorToast: true },
  );
  return data;
}

export async function fetchSystemMetrics(): Promise<SystemMetrics> {
  const { data } = await api.get<SystemMetrics>("/admin/metrics", {
    skipErrorToast: true,
  });
  return data;
}

export async function runReconciliation(): Promise<ReconciliationRunResponse> {
  const { data } = await api.post<ReconciliationRunResponse>(
    "/reconciliation/runs",
    { notes: "Proof Center" },
  );
  return data;
}

export async function runStockReconciliation(): Promise<StockReconciliationResponse> {
  const { data } = await api.post<StockReconciliationResponse>(
    "/stock/reconciliation",
    undefined,
    { skipErrorToast: true },
  );
  return data;
}

export async function fetchReconciliationHistory(): Promise<
  ReconciliationRunResponse[]
> {
  const { data } = await api.get<PageResponse<ReconciliationRunResponse>>(
    "/reconciliation/runs",
    { params: { size: 5 }, skipErrorToast: true },
  );
  return data.content;
}

export async function fetchIdempotencyCache(
  key: string,
): Promise<IdempotencyInspectionResponse> {
  const { data } = await api.get<IdempotencyInspectionResponse>(
    "/admin/idempotency",
    { params: { key }, skipErrorToast: true },
  );
  return data;
}

export async function fetchOutboxSummary(): Promise<OutboxSummaryResponse> {
  const { data } = await api.get<OutboxSummaryResponse>(
    "/admin/outbox/summary",
    { skipErrorToast: true },
  );
  return data;
}
