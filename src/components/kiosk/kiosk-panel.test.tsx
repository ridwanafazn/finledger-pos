import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { clearCart } from "@/lib/cart";
import { chooseStore } from "@/lib/store";
import { FakeBackend } from "@/test/backend";
import { KioskPanel } from "./kiosk-panel";

const RICE = "Beras Pandan Wangi";
const OPEN_KEY = "finledger.open_order.customer";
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
  screen.findByRole("button", { name: new RegExp(`^${RICE}`) });

async function addRiceAndPay() {
  await user.click(await shelf());
  await waitFor(() => expect(button(/^Bayar/)).toBeEnabled());
  await user.click(button(/^Bayar/));
}

describe("paying", () => {
  it("charges the balance and points, then shows the journal", async () => {
    openKiosk();
    await user.click(await shelf());
    await user.click(await cart().findByRole("radio", { name: /Semua/ }));
    await user.click(button(/^Bayar Rp72\.000/));

    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(await cart().findByText(/Seimbang, selisih Rp0 dan 0 poin/)).toBeVisible();
    expect(await cart().findByText(/67 poin sudah masuk/, {}, { timeout: 3_000 })).toBeVisible();
    expect(backend.balances).toEqual({ IDR: 433_000, A_POIN: 67 });
    expect(localStorage.getItem(OPEN_KEY)).toBeNull();
  });

  it("waits while the ledger is still working on it, then shows the journal", async () => {
    backend.slowPayments = 1;
    openKiosk();
    await addRiceAndPay();
    expect(await cart().findByText(/Rp72\.000 berhasil/, {}, { timeout: 4_000 })).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
  });

  it("keeps the purchase open when the ledger takes too long", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    backend.slowPayments = 99;
    openKiosk();
    await addRiceAndPay();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(await cart().findByText(/Kami belum tahu apakah Rp72\.000/)).toBeVisible();
    expect(cart().queryByText(/berhasil/)).toBeNull();
    expect(localStorage.getItem(OPEN_KEY)).not.toBeNull();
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
    await user.click(await shelf());
    expect(await cart().findByText(/Saldo kurang Rp71\.000/)).toBeVisible();
    expect(button(/^Bayar/)).toBeDisabled();
  });

  it("keeps the cart, explains a refusal, and gives the goods back", async () => {
    backend.failNext("/pay", {
      status: 409,
      errorCode: "CONFLICT",
      detail: "Akun berstatus SUSPENDED",
    });
    openKiosk();
    await addRiceAndPay();
    expect(await cart().findByText("Akun berstatus SUSPENDED")).toBeVisible();
    expect(button(/^Bayar/)).toBeEnabled();
    expect(backend.orders[0].status).toBe("CANCELLED");
    expect(localStorage.getItem(OPEN_KEY)).toBeNull();
  });

  it("shows the new price before charging it", async () => {
    openKiosk();
    await user.click(await shelf());
    backend.products[0].price = 75_000;
    await waitFor(() => expect(button(/^Bayar/)).toBeEnabled());
    await user.click(button(/^Bayar Rp72/));
    expect(await cart().findByText(/Harga berubah/)).toBeVisible();
    expect(backend.payments()).toHaveLength(0);
    await user.click(await cart().findByRole("button", { name: /^Bayar Rp75\.000/ }));
    expect(await cart().findByText(/Rp75\.000 berhasil/)).toBeVisible();
  });

  it("takes a voucher off the total, once the cart is large enough", async () => {
    const coupon = { code: "X", description: null, endsAt: "2099-01-01T00:00:00", usedOrderId: null };
    backend.coupons = [
      { ...coupon, id: "c1", name: "Potongan 10 ribu", discountAmount: 10_000, minSpend: 50_000, usable: true },
      { ...coupon, id: "c2", name: "Potongan besar", discountAmount: 50_000, minSpend: 500_000, usable: true },
      { ...coupon, id: "c3", name: "Kopi susu", discountAmount: 0, minSpend: 0, usable: false },
    ];
    openKiosk();
    await user.click(await shelf());
    const select = await cart().findByRole("combobox", { name: "Pakai voucher" });
    expect(within(select).getByRole("option", { name: /Potongan besar/ })).toBeDisabled();
    expect(within(select).queryByRole("option", { name: /Kopi/ })).toBeNull();
    await user.selectOptions(select, "c1");
    await user.click(button(/^Bayar Rp62\.000/));
    expect(await cart().findByText(/Rp62\.000 berhasil/)).toBeVisible();
    expect(backend.balances.IDR).toBe(438_000);
  });

  it("asks for an address before delivering", async () => {
    openKiosk();
    await user.click(await shelf());
    await user.click(cart().getByRole("radio", { name: "Antar ke alamat" }));
    await waitFor(() => expect(button(/^Bayar/)).toBeEnabled());
    await user.click(button(/^Bayar/));
    expect(cart().getByLabelText("Alamat pengantaran")).toHaveFocus();
    expect(backend.orders).toHaveLength(0);
    await user.type(cart().getByLabelText("Alamat pengantaran"), "Jl. Otista 1");
    await user.click(button(/^Bayar/));
    expect(await cart().findByText(/disiapkan lalu diantar/)).toBeVisible();
    expect(backend.orders[0].deliveryAddress).toBe("Jl. Otista 1");
  });

  it("does not let an admin shop, because orders belong to a wallet", async () => {
    backend.asAdmin();
    openKiosk();
    await user.click(await shelf());
    expect(await cart().findByText(/Akun admin tidak bisa belanja/)).toBeVisible();
    expect(button(/^Bayar/)).toBeDisabled();
  });
});

/** The order is made first, then paid; either answer can get lost. */
describe.each(["/orders", "/pay"])("no answer from %s", (step) => {
  it("is never charged twice when the backend had already processed it", async () => {
    backend.failNext(step, "lose-answer");
    openKiosk();
    await addRiceAndPay();

    expect(await cart().findByText(/Kami belum tahu apakah Rp72\.000/)).toBeVisible();
    expect(cart().queryByRole("button", { name: /^Bayar/ })).toBeNull();

    await user.click(button(/Selesaikan pembayaran/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.orders).toHaveLength(1);
    expect(backend.payments()).toHaveLength(1);
    expect(backend.balances.IDR).toBe(428_000);
  });

  it("goes through on retry when the backend never saw it", async () => {
    backend.failNext(step, "unreachable");
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Selesaikan/ }));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.orders).toHaveLength(1);
    expect(backend.payments()).toHaveLength(1);
  });

  it("survives a reload", async () => {
    backend.failNext(step, "lose-answer");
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

  it("keeps items that were added while it was open", async () => {
    backend.failNext(step, "lose-answer");
    openKiosk();
    await addRiceAndPay();
    await cart().findByText(/Kami belum tahu/);
    await user.click(await shelf());
    await user.click(button(/Selesaikan pembayaran/));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    await user.click(button(/Belanja lagi/));
    expect(button(/^Bayar Rp72\.000/)).toBeVisible();
  });

  it("frees the cart when it is cancelled before it was paid", async () => {
    backend.failNext(step, "unreachable");
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Batalkan/ }));
    expect(await cart().findByText(/Saldo tidak terpotong/)).toBeVisible();
    expect(button(/^Bayar/)).toBeEnabled();
    expect(backend.payments()).toHaveLength(0);
    expect(backend.orders.every((order) => order.status === "CANCELLED")).toBe(true);
    expect(localStorage.getItem(OPEN_KEY)).toBeNull();
  });
});

describe("cancelling an uncertain payment", () => {
  it("shows the receipt when it had been paid after all", async () => {
    backend.failNext("/pay", "lose-answer");
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Batalkan/ }));
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()).toHaveLength(1);
  });

  it("stays open while the backend does not answer", async () => {
    backend.failNext("/pay", "lose-answer");
    backend.failNext("/cancel", "unreachable");
    openKiosk();
    await addRiceAndPay();
    await user.click(await cart().findByRole("button", { name: /Batalkan/ }));
    expect(await cart().findByText(/tidak dapat dihubungi|Tidak ada respons/)).toBeVisible();
    expect(localStorage.getItem(OPEN_KEY)).not.toBeNull();
  });
});

describe("the shelf", () => {
  it("sells what the store has, and nothing that ran out", async () => {
    openKiosk();
    expect(await screen.findByText(/Belanja dari/)).toHaveTextContent("Toko Melati, Bekasi");
    expect(await screen.findByRole("button", { name: /^Chitato.*Habis/ })).toBeDisabled();
    expect(screen.getByRole("link", { name: /^Indomie.*Sisa sedikit/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^Beras/ })).toHaveAttribute("href", "/produk/beras-pandan-5kg");
  });

  it("asks the backend once per pause in typing", async () => {
    openKiosk();
    await shelf();
    const before = backend.count("/products?");
    await user.type(screen.getByRole("searchbox"), "indomie");
    await waitFor(() => expect(screen.queryByRole("link", { name: /^Beras/ })).toBeNull());
    expect(screen.getByRole("link", { name: /^Indomie/ })).toBeVisible();
    expect(backend.count("/products?")).toBe(before + 1);
  });

  it("adds the next page to the shelf", async () => {
    for (let i = 0; i < 30; i += 1) {
      const sku = `sim-${i}`;
      backend.products.push({ ...backend.products[0], sku, name: `Barang ${i}` });
      backend.stock["loc-toko-001"][sku] = 20;
    }
    openKiosk();
    await shelf();
    expect(screen.queryByRole("link", { name: /^Barang 29/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Tampilkan lebih banyak" }));
    expect(await screen.findByRole("link", { name: /^Barang 29/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /^Beras/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Tampilkan lebih banyak" })).toBeNull();
  });

  it("pays the chosen store", async () => {
    chooseStore(backend.locations[1]);
    openKiosk();
    await addRiceAndPay();
    expect(await cart().findByText(/Rp72\.000 berhasil/)).toBeVisible();
    expect(backend.payments()[0].entries[1].ownerId).toBe("store-toko-002");
  });

  it("falls back to an open store when the remembered one has closed", async () => {
    chooseStore({ ...backend.locations[1], id: "loc-tutup" });
    openKiosk();
    await waitFor(() => expect(screen.getByText(/Belanja dari/)).toHaveTextContent("Toko Melati"));
  });

  it("offers a retry when products cannot be loaded", async () => {
    backend.failNext("/products?", { status: 503, detail: "Layanan sibuk" });
    openKiosk();
    expect(await screen.findByText(/Layanan sibuk/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await shelf()).toBeEnabled();
  });
});
