import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { api } from "@/lib/api";
import { FakeBackend } from "@/test/backend";
import { OrderDetail } from "./order-detail";
import { OrdersPage } from "./orders-page";
import { StoreOrdersPage } from "./store-orders-page";

let backend: FakeBackend;

beforeEach(async () => {
  backend = new FakeBackend().install();
  await api.post("/orders", {
    locationId: "loc-toko-001",
    fulfillment: "PICKUP",
    expectedTotal: 72_000 * 2,
    items: [{ sku: "beras-pandan-5kg", quantity: 2 }],
  });
});

const pay = () => api.post("/orders/order-1/pay", { idr: 144_000, points: 0 });
const detail = (id = "order-1") =>
  render(
    <WalletProvider>
      <OrderDetail id={id} />
    </WalletProvider>,
  );
const click = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }));

it("lists the orders, each leading to its own page", async () => {
  render(<OrdersPage />);
  const link = await screen.findByRole("link", { name: /Menunggu pembayaran.*Beras/ });
  expect(link).toHaveAttribute("href", "/pesanan/order-1");
});

it("pays an order that was left open, once, even when the answer is lost", async () => {
  detail();
  backend.failNext("/pay", "lose-answer");
  await click(/^Bayar Rp144\.000/);
  expect(await screen.findByRole("heading", { name: "Sudah dibayar" })).toBeVisible();
  expect(backend.payments()).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /^Bayar/ })).toBeNull();
});

it("does not offer to pay again while the ledger is still working on it", async () => {
  backend.slowPayments = 1;
  detail();
  await click(/^Bayar Rp144\.000/);
  expect(await screen.findByRole("heading", { name: "Pembayaran sedang diproses" })).toBeVisible();
  expect(screen.queryByRole("button", { name: /^Bayar|Batalkan/ })).toBeNull();
  await pay();
  expect(
    await screen.findByRole("heading", { name: "Sudah dibayar" }, { timeout: 5_000 }),
  ).toBeVisible();
});

it("cancels an order that is not paid yet", async () => {
  detail();
  await click("Batalkan pesanan");
  expect(await screen.findByRole("heading", { name: "Dibatalkan" })).toBeVisible();
  expect(screen.getByText("Saldo tidak terpotong.")).toBeVisible();
});

it("asks for part of the goods back, with one key per request", async () => {
  await pay();
  detail();
  await click("Ajukan pengembalian");
  await userEvent.selectOptions(screen.getByLabelText("Beras Pandan Wangi"), "1");
  await click("Kirim pengajuan");
  expect(await screen.findByText("Tulis alasannya dulu.")).toBeVisible();
  await userEvent.type(screen.getByLabelText("Alasan"), "Karung sobek");
  backend.failNext("/refunds", "lose-answer");
  await click("Kirim pengajuan");
  expect(await screen.findByText(/tidak akan tercatat dua kali/)).toBeVisible();
  await click("Kirim pengajuan");
  expect(await screen.findByText("Menunggu keputusan admin")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Ajukan pengembalian" })).toBeNull();
  const sent = backend.requests.filter((request) => request.url.endsWith("/refunds"));
  expect(new Set(sent.map((request) => request.key)).size).toBe(1);
  expect(backend.orders[0].refunds[0].items[0].quantity).toBe(1);
});

it("says so when the order is someone else's", async () => {
  detail("order-99");
  expect(await screen.findByText("Pesanan ini tidak ada di akun Anda.")).toBeVisible();
});

it("moves an order through the store one step at a time", async () => {
  await pay();
  backend.asStaff(["STORE_STAFF"], "toko-001");
  render(<StoreOrdersPage />);
  await click(/^Mulai siapkan/);
  await click(/^Tandai siap/);
  await click(/^Serahkan ke pembeli/);
  expect(await screen.findByText(/Semua pesanan sudah diserahkan/)).toBeVisible();
  expect(backend.orders[0].status).toBe("COMPLETED");
});

it("reloads the order when a colleague was faster", async () => {
  await pay();
  backend.asStaff(["STORE_STAFF"], "toko-001");
  render(<StoreOrdersPage />);
  await screen.findByRole("button", { name: /^Mulai siapkan/ });
  Object.assign(backend.orders[0], { status: "PREPARING", nextStatus: "READY" });
  await click(/^Mulai siapkan/);
  expect(await screen.findByText("Status pesanan sudah berubah")).toBeVisible();
  expect(await screen.findByRole("button", { name: /^Tandai siap/ })).toBeVisible();
});

it("keeps store orders away from buyers", () => {
  render(<StoreOrdersPage />);
  expect(screen.getByText("Akun Anda tidak punya akses ke halaman ini")).toBeVisible();
  expect(backend.count("/store-orders")).toBe(0);
});
