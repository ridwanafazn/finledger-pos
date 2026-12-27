import { useMemo, useSyncExternalStore } from "react";
import { api, toApiProblem } from "@/lib/api";
import { getWalletOwnerId } from "@/lib/auth";
import { parseBackendDate } from "@/lib/format";
import type {
  ApiProblem,
  CheckoutRequest,
  CheckoutResponse,
  PageResponse,
  TransactionSummaryResponse,
} from "@/types/api";

/**
 * A payment whose outcome is not known yet. It is written before the request
 * leaves and removed only by a definite answer, so a timeout, a crash or a
 * reload always retries the same payment with the same key. The backend charges
 * a key at most once.
 */
export interface OpenPayment {
  request: CheckoutRequest;
  items: Array<{ productId: string; qty: number }>;
  /** Start of the first attempt, epoch milliseconds. */
  startedAt: number;
  /** Last moment a request may still have been under way. */
  sentAt: number;
}

export type PaymentOutcome =
  | { kind: "paid"; response: CheckoutResponse; items: OpenPayment["items"] }
  | { kind: "rejected"; message: string }
  | { kind: "unknown"; message: string };

type Phase = "idle" | "paying" | "checking";

/** By then an earlier request has either finished or died with its server. */
const SETTLE_MS = 2 * 60_000;

let phase: Phase = "idle";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function setPhase(next: Phase) {
  phase = next;
  notify();
}

const storageKey = () => `finledger.open_payment.${getWalletOwnerId()}`;
const readRaw = () => window.localStorage.getItem(storageKey());

function parse(raw: string | null): OpenPayment | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as OpenPayment;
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

export function useOpenPayment(): { payment: OpenPayment | null; phase: Phase } {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const current = useSyncExternalStore(
    subscribe,
    () => phase,
    () => "idle" as const,
  );
  return { payment: useMemo(() => parse(raw), [raw]), phase: current };
}

function describe(problem: ApiProblem): string {
  return problem.detail ?? problem.title;
}

/** Whether the answer says nothing about the fate of the payment. */
function isInconclusive({ status, errorCode }: ApiProblem, retry: boolean) {
  if (status === 0 || status === 408 || status >= 500) return true;
  if (errorCode === "IDEMPOTENCY_REJECTED") return true;
  // Refused at the door: this attempt did nothing, but an earlier one may have.
  return retry && [401, 403, 429].includes(status);
}

async function send(
  payment: OpenPayment,
  next: Exclude<Phase, "idle">,
): Promise<PaymentOutcome> {
  const slot = storageKey();
  const save = () =>
    window.localStorage.setItem(
      slot,
      JSON.stringify({ ...payment, sentAt: Date.now() }),
    );
  save();
  setPhase(next);

  try {
    const { data } = await api.post<CheckoutResponse>(
      "/ledger/checkout",
      payment.request,
      {
        headers: { "X-Idempotency-Key": payment.request.idempotencyKey },
        skipErrorToast: true,
      },
    );
    window.localStorage.removeItem(slot);
    return { kind: "paid", response: data, items: payment.items };
  } catch (caught) {
    const problem = toApiProblem(caught);
    if (isInconclusive(problem, next === "checking")) {
      // An attempt can last minutes, and the backend may outlive our timeout.
      const stored = parse(window.localStorage.getItem(slot));
      if (stored?.request.idempotencyKey === payment.request.idempotencyKey) {
        save();
      }
      return {
        kind: "unknown",
        message:
          problem.errorCode === "IDEMPOTENCY_REJECTED"
            ? "Pembayaran masih diproses. Coba lagi sebentar."
            : describe(problem),
      };
    }
    window.localStorage.removeItem(slot);
    return { kind: "rejected", message: describe(problem) };
  } finally {
    setPhase("idle");
  }
}

/** Starts a new payment, unless one is still open: that one goes first. */
export async function pay(
  request: CheckoutRequest,
  items: OpenPayment["items"],
): Promise<PaymentOutcome> {
  if (phase !== "idle" || parse(readRaw())) {
    return {
      kind: "unknown",
      message: "Selesaikan dulu pembayaran sebelumnya.",
    };
  }
  return send({ request, items, startedAt: Date.now(), sentAt: 0 }, "paying");
}

/** Sends the open payment again. If it already went through, nothing is charged. */
export async function resumePayment(): Promise<PaymentOutcome | null> {
  const payment = parse(readRaw());
  if (!payment || phase !== "idle") return null;
  return send(payment, "checking");
}

/** Looks for the payment in the ledger, newest first, back to when it began. */
async function isRecorded(payment: OpenPayment): Promise<boolean> {
  const size = 100;
  // An hour of slack, because this clock and the server's may differ.
  const oldest = payment.startedAt - 60 * 60_000;
  for (let page = 0; ; page += 1) {
    const { data } = await api.get<PageResponse<TransactionSummaryResponse>>(
      "/ledger/transactions",
      {
        params: { referenceType: "PAYMENT", page, size },
        skipErrorToast: true,
      },
    );
    const { content } = data;
    if (
      content.some(
        (item) => item.idempotencyKey === payment.request.idempotencyKey,
      )
    ) {
      return true;
    }
    const last = content.at(-1);
    if (
      !last ||
      content.length < size ||
      parseBackendDate(last.createdAt).getTime() < oldest
    ) {
      return false;
    }
  }
}

/** Drops the open payment, but only once it is certain that it never happened. */
export async function cancelPayment(): Promise<PaymentOutcome | null> {
  const payment = parse(readRaw());
  if (!payment || phase !== "idle") return null;

  if (Date.now() - payment.sentAt < SETTLE_MS) {
    return {
      kind: "unknown",
      message:
        "Pembayaran baru saja dikirim dan mungkin masih diproses. Coba batalkan lagi dua menit lagi.",
    };
  }

  setPhase("checking");
  let recorded: boolean;
  try {
    recorded = await isRecorded(payment);
  } catch (caught) {
    return { kind: "unknown", message: describe(toApiProblem(caught)) };
  } finally {
    setPhase("idle");
  }

  // Already paid: the same key returns the original receipt.
  if (recorded) return send(payment, "checking");

  window.localStorage.removeItem(storageKey());
  notify();
  return { kind: "rejected", message: "Pembayaran dibatalkan. Saldo tidak terpotong." };
}
