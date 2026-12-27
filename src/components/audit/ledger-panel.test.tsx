import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { api } from "@/lib/api";
import { FakeBackend } from "@/test/backend";
import { LedgerPanel } from "./ledger-panel";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
});

const openLedger = () =>
  render(
    <WalletProvider>
      <LedgerPanel />
    </WalletProvider>,
  );

it("lists purchases with their points and opens a balanced journal", async () => {
  await api.post("/ledger/checkout", {
    idempotencyKey: "k",
    totalAmount: 72_000,
    tenders: [
      { currency: "IDR", amount: 70_000 },
      { currency: "A_POIN", amount: 2_000 },
    ],
  });
  openLedger();
  const list = within(await screen.findByRole("list"));
  expect(list.getByRole("button", { name: /Poin dari belanja.*70 poin/ })).toBeVisible();
  await userEvent.click(list.getByRole("button", { name: /^Belanja.*Rp72\.000/ }));
  expect((await screen.findAllByText(/Seimbang, selisih Rp0 dan 0 poin/))[0]).toBeVisible();
});

it("invites to shop when there is nothing yet", async () => {
  openLedger();
  expect(await screen.findByText("Belum ada transaksi")).toBeVisible();
});

it("says so when the history cannot be loaded", async () => {
  backend.failNext("/ledger/transactions", { status: 503, detail: "Backend mati" });
  openLedger();
  expect(await screen.findByText(/Riwayat tidak dapat dimuat\. Backend mati/)).toBeVisible();
});

it("names the owner of a transaction to an admin only", async () => {
  await api.post("/ledger/checkout", {
    idempotencyKey: "k",
    totalAmount: 1_000,
    tenders: [{ currency: "IDR", amount: 1_000 }],
  });
  const { unmount } = openLedger();
  expect(await screen.findByRole("button", { name: /^Belanja\s*27 Des/ })).toBeVisible();
  unmount();
  backend.asAdmin();
  openLedger();
  expect(await screen.findByRole("button", { name: /^Poin dari belanja\s*customer, 27 Des/ })).toBeVisible();
  expect(screen.getByText("Pemilik")).toBeInTheDocument();
});
