import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { api } from "@/lib/api";
import { FakeBackend } from "@/test/backend";
import { RefundPage } from "./refund-page";

let backend: FakeBackend;

beforeEach(async () => {
  backend = new FakeBackend().install();
  await api.post("/ledger/checkout", {
    idempotencyKey: "k",
    totalAmount: 72_000,
    tenders: [{ currency: "IDR", amount: 72_000 }],
  });
});

const show = () =>
  render(
    <WalletProvider>
      <RefundPage />
    </WalletProvider>,
  );
const click = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }));

const openPayments = async () =>
  userEvent.selectOptions(await screen.findByLabelText("Tampilkan"), "PAYMENTS");

async function askRefund(reason = "Barang rusak") {
  backend.asAdmin();
  show();
  await openPayments();
  await click(/^customer/);
  await userEvent.type(screen.getByLabelText("Alasan pengembalian"), reason);
  await click("Kembalikan pembayaran");
  return within(screen.getByRole("dialog"));
}
const reversals = () =>
  backend.requests.filter((request) => request.url.endsWith("/reverse"));

it("is closed to everyone but admins", () => {
  show();
  expect(screen.getByText("Halaman ini khusus admin")).toBeVisible();
  expect(backend.count("referenceType=PAYMENT")).toBe(0);
});

it("refunds after a confirmation and marks the payment", async () => {
  const dialog = await askRefund();
  expect(reversals()).toHaveLength(0);
  await click("Ya, kembalikan");
  expect(await dialog.findByText(/72 poin dari belanja ini ikut ditarik/)).toBeVisible();
  expect(dialog.getByText("Jurnal pengembalian")).toBeVisible();
  await click("Tutup");
  expect(await screen.findByRole("button", { name: /Sudah dikembalikan/ })).toBeVisible();
});

it("needs a reason", async () => {
  backend.asAdmin();
  show();
  await openPayments();
  await click(/^customer/);
  await click("Kembalikan pembayaran");
  expect(screen.getByLabelText("Alasan pengembalian")).toHaveFocus();
  expect(screen.getByText("Tulis alasannya dulu.")).toBeVisible();
});

it("finds out that the refund happened when its answer is lost", async () => {
  const dialog = await askRefund();
  backend.failNext("/reverse", "lose-answer");
  await click("Ya, kembalikan");
  expect(await dialog.findByText("Belanja ini sudah dikembalikan.")).toBeVisible();
  expect(dialog.queryByRole("alert")).toBeNull();
});

it("retries with the same key while the result is unknown", async () => {
  const dialog = await askRefund();
  backend.failNext("/reverse", "unreachable");
  backend.failNext("/ledger/transactions/tx-1", "unreachable");
  await click("Ya, kembalikan");
  expect(await dialog.findByText(/hasilnya belum pasti/)).toBeVisible();
  await click("Ya, kembalikan");
  expect(await dialog.findByText(/sudah dikembalikan/)).toBeVisible();
  expect(new Set(reversals().map((request) => request.key)).size).toBe(1);
});

it("searches by customer", async () => {
  backend.asAdmin();
  show();
  await openPayments();
  await userEvent.type(screen.getByLabelText("Username pelanggan"), "Budi{Enter}");
  expect(await screen.findByText(/Tidak ada belanja dari budi/)).toBeVisible();
});

async function buyThroughOrder(status: "PAID" | "COMPLETED" = "COMPLETED") {
  const { data } = await api.post("/orders", {
    locationId: "loc-toko-001",
    fulfillment: "PICKUP",
    expectedTotal: 72_000,
    items: [{ sku: "beras-pandan-5kg", quantity: 1 }],
  });
  await api.post(`/orders/${data.id}/pay`, { idr: 72_000, points: 0 });
  backend.orders[0].status = status;
  await api.post(`/orders/${data.id}/refunds`, {
    reason: "Karung sobek",
    items: [{ sku: "beras-pandan-5kg", quantity: 1 }],
  });
}

it("approves a request and puts only the chosen goods back on the shelf", async () => {
  await buyThroughOrder();
  backend.asAdmin();
  show();
  await click(/Karung sobek/);
  await userEvent.click(screen.getByRole("checkbox", { name: /Layak dijual lagi, Beras/ }));
  backend.failNext("/approve", "lose-answer");
  await click("Setujui");
  expect(await screen.findByText(/hasilnya belum pasti/)).toBeVisible();
  await click("Setujui");
  expect(await screen.findByText(/Uangnya sudah masuk/)).toBeVisible();
  expect(screen.getByText("Kembali ke rak")).toBeVisible();
  expect(backend.orders[0].refunds[0].items[0].restock).toBe(true);
});

it("does not ask about the shelf while the store still has the goods", async () => {
  await buyThroughOrder("PAID");
  backend.asAdmin();
  show();
  await click(/Karung sobek/);
  expect(screen.queryByRole("checkbox")).toBeNull();
  await userEvent.type(screen.getByLabelText(/Catatan/), "Foto belum ada");
  await click("Tolak");
  expect(await screen.findByText(/Ditolak admin/)).toBeVisible();
  expect(backend.orders[0].refunds[0].note).toBe("Foto belum ada");
});

it("sends an admin to the order instead of reversing its payment", async () => {
  await buyThroughOrder();
  backend.asAdmin();
  show();
  await openPayments();
  expect(await screen.findByRole("link", { name: /customer/ })).toHaveAttribute("href", "/pesanan/order-1");
});
