import type { AxiosAdapter } from "axios";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { api } from "@/lib/api";
import { clearCart } from "@/lib/cart";
import { PRODUCTS } from "@/lib/catalog";
import { FakeBackend } from "@/test/backend";
import { KioskPanel } from "./kiosk-panel";

const RICE = PRODUCTS[0];
const OPEN_KEY = "finledger.open_payment.customer";
let backend: FakeBackend;
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  backend = new FakeBackend().install();
  user = userEvent.setup();
});

const openKiosk = () =>
  render(
    <WalletProvider>
      <KioskPanel />
    </WalletProvider>,
  );
const cart = () => within(screen.getByRole("complementary"));
const button = (name: RegExp) => cart().getByRole("button", { name });
const shelf = () =>
  screen.getByRole("button", { name: new RegExp(`^${RICE.name}`) });

async function addRiceAndPay() {
  await user.click(shelf());
  await waitFor(() => expect(button(/^Bayar/)).toBeEnabled());
  await user.click(button(/^Bayar/));
}

describe("paying", () => {
  it("charges the balance and points, then shows the journal", async () => {
    openKiosk();
    await user.click(shelf());
    await user.click(await cart().findByRole("radio", { name: /Semua/ }));
    await user.click(button(/^Bayar Rp72\.000/));

    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(await cart().findByText(/Seimbang, selisih Rp0 dan 0 poin/)).toBeVisible();
    expect(await cart().findByText(/67 poin sudah masuk/, {}, { timeout: 3_000 })).toBeVisible();
    expect(backend.balances).toEqual({ IDR: 433_000, A_POIN: 67 });
    expect(localStorage.getItem(OPEN_KEY)).toBeNull();
  });

  it("does not claim points have arrived while they are still on their way", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    backend.rewardsPaused = true;
    openKiosk();
    await addRiceAndPay();

    expect(await cart().findByText(/72 poin sedang dikirim/)).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(cart().queryByText(/sudah masuk/)).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(cart().getByText(/72 poin belum masuk/)).toBeVisible();
  });

  it("blocks a payment that the balance cannot cover", async () => {
    backend.balances = { IDR: 1_000, A_POIN: 0 };
    openKiosk();
    await user.click(shelf());
    expect(await cart().findByText(/Saldo kurang Rp71\.000/)).toBeVisible();
    expect(button(/^Bayar/)).toBeDisabled();
  });

  it("keeps the cart and explains a refusal", async () => {
    backend.failNext("/ledger/checkout", {
      status: 409,
      errorCode: "CONFLICT",
      detail: "Akun berstatus SUSPENDED",
    });
    openKiosk();
    await addRiceAndPay();
    expect(await cart().findByText("Akun berstatus SUSPENDED")).toBeVisible();
    expect(button(/^Bayar/)).toBeEnabled();
    expect(localStorage.getItem(OPEN_KEY)).toBeNull();
  });
});

describe("a payment without an answer", () => {
  it("is never charged twice when the backend had already processed it", async () => {
    backend.failNext("/ledger/checkout", "lose-answer");
    openKiosk();
    await addRiceAndPay();

    expect(await cart().findByText(/Kami belum tahu apakah Rp72\.000/)).toBeVisible();
    expect(cart().queryByRole("button", { name: /^Bayar/ })).toBeNull();
    expect(backend.payments()).toHaveLength(1);

    await user.click(button(/Selesaikan pembayaran/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
    expect(backend.balances.IDR).toBe(428_000);
    const keys = backend.requests
      .filter((request) => request.url === "/ledger/checkout")
      .map((request) => request.key);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it("goes through on retry when the backend never saw it", async () => {
    backend.failNext("/ledger/checkout", "unreachable");
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Selesaikan/ }));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
  });

  it("survives a reload", async () => {
    backend.failNext("/ledger/checkout", "lose-answer");
    const { unmount } = openKiosk();
    await addRiceAndPay();
    await cart().findByText(/Kami belum tahu/);
    unmount();
    clearCart();

    openKiosk();
    await user.click(button(/Selesaikan pembayaran/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
  });

  it("stays open while the first request is still being processed", async () => {
    backend.failNext("/ledger/checkout", "lose-answer");
    backend.failNext("/ledger/checkout", { status: 409, errorCode: "IDEMPOTENCY_REJECTED" });
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Selesaikan/ }));
    expect(await cart().findByText(/masih diproses/)).toBeVisible();
    expect(localStorage.getItem(OPEN_KEY)).not.toBeNull();
  });

  it("keeps items that were added while it was open", async () => {
    backend.failNext("/ledger/checkout", "lose-answer");
    openKiosk();
    await addRiceAndPay();
    await cart().findByText(/Kami belum tahu/);
    await user.click(shelf());
    await user.click(button(/Selesaikan pembayaran/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    await user.click(button(/Belanja lagi/));
    expect(button(/^Bayar Rp72\.000/)).toBeVisible();
  });
});

describe("cancelling an uncertain payment", () => {
  async function interrupt(fault: "lose-answer" | "unreachable") {
    backend.failNext("/ledger/checkout", fault);
    openKiosk();
    await addRiceAndPay();
    await cart().findByText(/Kami belum tahu/);
  }
  function age(ms: number) {
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + ms);
  }

  it("waits while the request could still be running", async () => {
    await interrupt("unreachable");
    await user.click(button(/Batalkan/));
    expect(await cart().findByText(/mungkin masih diproses/)).toBeVisible();
    expect(localStorage.getItem(OPEN_KEY)).not.toBeNull();
  });

  it("counts the wait from the end of a slow attempt", async () => {
    const send = api.defaults.adapter as AxiosAdapter;
    api.defaults.adapter = (config) => {
      if (config.url === "/ledger/checkout") age(130_000);
      return send(config);
    };
    await interrupt("unreachable");
    await user.click(button(/Batalkan/));
    expect(await cart().findByText(/mungkin masih diproses/)).toBeVisible();
  });

  it("frees the cart when no payment was recorded", async () => {
    await interrupt("unreachable");
    age(3 * 60_000);
    await user.click(button(/Batalkan/));
    expect(await cart().findByText(/Saldo tidak terpotong/)).toBeVisible();
    expect(button(/^Bayar/)).toBeEnabled();
    expect(backend.payments()).toHaveLength(0);
  });

  it("finds the payment behind more than a page of newer ones", async () => {
    await interrupt("lose-answer");
    const [payment] = backend.payments();
    payment.createdAt = new Date().toISOString();
    for (let i = 0; i < 120; i += 1) {
      backend.journals.push({ ...payment, id: `n${i}`, idempotencyKey: `n${i}` });
    }
    age(3 * 60_000);
    await user.click(button(/Batalkan/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
  });

  it("shows the receipt when it had been paid after all", async () => {
    await interrupt("lose-answer");
    age(3 * 60_000);
    await user.click(button(/Batalkan/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
  });
});
