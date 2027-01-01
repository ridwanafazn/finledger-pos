import { useMemo, useSyncExternalStore } from "react";
import { api, toApiProblem, withIdempotencyKey } from "@/lib/api";
import { getWalletOwnerId } from "@/lib/auth";
import { cancelOrder, fetchOrder, payOrder } from "@/lib/orders";
import type { ApiProblem, OrderRequest, OrderResponse } from "@/types/api";

/**
 * A purchase whose outcome is not known yet: an order is made, then paid. It is
 * written before the first request leaves and removed only by a definite answer,
 * so a timeout, a crash or a reload always goes on with the same order. The
 * backend makes one order per key and charges an order at most once.
 */
export interface OpenPayment {
  key: string;
  request: OrderRequest;
  tender: { idr: number; points: number };
  /** Known once the backend has confirmed the order. */
  orderId?: string;
}

export type PaymentOutcome =
  | { kind: "paid"; order: OrderResponse }
  | { kind: "rejected"; message: string; errorCode?: string }
  | { kind: "unknown"; message: string };

type Phase = "idle" | "paying" | "checking";

let phase: Phase = "idle";
const listeners = new Set<() => void>();

function setPhase(next: Phase) {
  phase = next;
  listeners.forEach((listener) => listener());
}

const storageKey = () => `finledger.open_order.${getWalletOwnerId()}`;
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

/** Whether the answer says nothing about the fate of the purchase. */
function isInconclusive({ status }: ApiProblem) {
  // 401, 403 and 429 are refused at the door; an earlier attempt may have worked.
  return status === 0 || status >= 500 || [401, 403, 408, 429].includes(status);
}

const rejected = (problem: ApiProblem): PaymentOutcome => ({
  kind: "rejected",
  message: problem.detail ?? problem.title,
  errorCode: problem.errorCode,
});

const CANCELLED: PaymentOutcome = {
  kind: "rejected",
  message: "Pembayaran dibatalkan. Saldo tidak terpotong.",
};

async function makeOrder(payment: OpenPayment): Promise<OrderResponse> {
  const { data } = await api.post<OrderResponse>("/orders", payment.request, {
    ...withIdempotencyKey(payment.key),
    skipErrorToast: true,
  });
  return data;
}

const ASK_TIMES = 5;
const ASK_EVERY_MS = 2_000;

/** Gives the goods back, unless the order turns out to be paid after all. */
async function abandon(orderId: string, reason: PaymentOutcome): Promise<PaymentOutcome> {
  try {
    await cancelOrder(orderId);
    return reason;
  } catch (caught) {
    if (isInconclusive(toApiProblem(caught))) throw caught;
    const order = await fetchOrder(orderId);
    if (order.processing) throw caught;
    return order.paymentTransactionId ? { kind: "paid", order } : reason;
  }
}

async function finish(payment: OpenPayment, save: (id: string) => void): Promise<PaymentOutcome> {
  let orderId = payment.orderId;
  if (!orderId) {
    try {
      orderId = (await makeOrder(payment)).id;
    } catch (caught) {
      const problem = toApiProblem(caught);
      if (isInconclusive(problem)) throw caught;
      return rejected(problem);
    }
    save(orderId);
  }
  try {
    // The ledger may still be working on it. Asking again joins the same payment.
    for (let asked = 0; asked < ASK_TIMES; asked++) {
      if (asked) await new Promise((resolve) => setTimeout(resolve, ASK_EVERY_MS));
      const order = await payOrder(orderId, payment.tender);
      if (!order.processing) return { kind: "paid", order };
    }
    return { kind: "unknown", message: "Pembayaran masih diproses." };
  } catch (caught) {
    const problem = toApiProblem(caught);
    if (isInconclusive(problem)) throw caught;
    return abandon(orderId, rejected(problem));
  }
}

/** Runs one attempt and forgets the purchase only after a definite answer. */
async function attempt(
  payment: OpenPayment,
  next: Exclude<Phase, "idle">,
  action: (save: (id: string) => void) => Promise<PaymentOutcome>,
): Promise<PaymentOutcome> {
  const slot = storageKey();
  const write = (value: OpenPayment) =>
    window.localStorage.setItem(slot, JSON.stringify(value));
  write(payment);
  setPhase(next);
  try {
    const outcome = await action((orderId) => write({ ...payment, orderId }));
    if (outcome.kind !== "unknown") window.localStorage.removeItem(slot);
    return outcome;
  } catch (caught) {
    const problem = toApiProblem(caught);
    return { kind: "unknown", message: problem.detail ?? problem.title };
  } finally {
    setPhase("idle");
  }
}

/** Starts a new purchase, unless one is still open: that one goes first. */
export async function pay(payment: OpenPayment): Promise<PaymentOutcome> {
  if (phase !== "idle" || parse(readRaw())) {
    return {
      kind: "unknown",
      message: "Selesaikan dulu pembayaran sebelumnya.",
    };
  }
  return attempt(payment, "paying", (save) => finish(payment, save));
}

/** Goes on with the open purchase. If it was already paid, nothing is charged. */
export async function resumePayment(): Promise<PaymentOutcome | null> {
  const payment = parse(readRaw());
  if (!payment || phase !== "idle") return null;
  return attempt(payment, "checking", (save) => finish(payment, save));
}

/**
 * Cancels the open purchase. The backend decides: once the order is cancelled, a
 * payment that is still under way is refused, and a paid order stays paid.
 */
export async function cancelPayment(): Promise<PaymentOutcome | null> {
  const payment = parse(readRaw());
  if (!payment || phase !== "idle") return null;
  return attempt(payment, "checking", async (save) => {
    let { orderId } = payment;
    if (!orderId) {
      // The same key returns the order if the lost request did make one.
      try {
        orderId = (await makeOrder(payment)).id;
      } catch (caught) {
        if (isInconclusive(toApiProblem(caught))) throw caught;
        return CANCELLED;
      }
      save(orderId);
    }
    return abandon(orderId, CANCELLED);
  });
}
